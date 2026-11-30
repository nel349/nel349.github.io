// The 3D night city behind the terminal. Everything is generated here: no model
// files, no textures beyond the landmark signs drawn on canvases at start-up.
// Towers are one instanced mesh whose windows are a shader, so the whole
// skyline is a single draw call.

import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  CanvasTexture,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  FogExp2,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  RenderPipeline,
  RingGeometry,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
  WebGPURenderer,
  ACESFilmicToneMapping,
} from "three/webgpu";
import {
  abs,
  color,
  float,
  floor,
  fract,
  hash,
  instanceIndex,
  length,
  max,
  mix,
  normalWorld,
  pass,
  positionLocal,
  positionWorld,
  screenUV,
  select,
  sin,
  smoothstep,
  step,
  time,
  uniform,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { agents, type AgentId } from "../data/agents";
import { projects } from "../data/profile";
import { dampVec, shotFor, type CameraMode, type Vec3 } from "./camera";
import { planCity, streetLoop, type Landmark } from "./layout";
import { AGENT_COLOR, CITY, PROJECT_COLOR } from "./palette";
import type { World } from "./types";

interface Walker {
  readonly id: AgentId;
  readonly body: Group;
  readonly visor: MeshBasicNodeMaterial;
  readonly ring: Mesh;
  readonly loop: Array<[number, number]>;
  readonly speed: number;
  progress: number;
  /** Plaza spot while gathered. */
  readonly seat: Vec3;
  glow: number;
}

interface Beacon {
  readonly projectId: string;
  readonly beam: MeshBasicNodeMaterial;
  readonly sign: Sprite;
  readonly landmark: Landmark;
  level: number;
}

export interface CityOptions {
  readonly canvas: HTMLCanvasElement;
  /** Render one still frame per change instead of animating. */
  readonly still: boolean;
  readonly onReady: () => void;
}

export async function createCity({ canvas, still, onReady }: CityOptions): Promise<World> {
  const renderer = new WebGPURenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  await renderer.init();
  let pixelRatio = Math.min(window.devicePixelRatio, 1.5);
  renderer.setPixelRatio(pixelRatio);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.82;

  const scene = new Scene();
  scene.background = new Color(CITY.night);
  scene.fog = new FogExp2(CITY.night, 0.0125);

  const camera = new PerspectiveCamera(42, 1, 0.5, 900);
  const plan = planCity(projects.map((p) => p.id));

  scene.add(sky(), ground(plan.extent), skyline(plan.towers));
  const beacons = plan.landmarks.map((l) => landmark(scene, l));
  const walkers = agents.map((a, i) => walker(scene, a.id, i, plan));
  const traffic = makeTraffic(scene, plan.streets);
  scene.add(motes());

  // A warm key light over the plaza and a cool fill, so the agents read.
  const plazaLight = new PointLight(CITY.signal, 260, 70, 1.4);
  plazaLight.position.set(0, 14, 0);
  const fill = new PointLight(0x5ee6ff, 60, 160, 1.2);
  fill.position.set(-40, 50, 30);
  scene.add(plazaLight, fill);

  // Post: bloom on the emissive city, then a vignette and faint scanlines.
  const pipeline = new RenderPipeline(renderer);
  const scenePass = pass(scene, camera);
  const sceneColor = scenePass.getTextureNode("output");
  const bloomStrength = uniform(0.55);
  const glow = bloom(sceneColor, 0.55, 0.35, 0.22);
  glow.strength = bloomStrength;
  const vignette = smoothstep(0.95, 0.25, length(screenUV.sub(0.5)).mul(1.15));
  const scan = sin(screenUV.y.mul(900)).mul(0.025).add(0.975);
  pipeline.outputNode = sceneColor.add(glow).mul(vignette).mul(scan);

  // Camera state.
  let mode: CameraMode = { kind: "orbit" };
  const eye: Vec3 = { x: 120, y: 80, z: 120 };
  const look: Vec3 = { x: 0, y: 30, z: 0 };
  const pointer = { x: 0, y: 0 };
  let gathered = false;
  let focused: string | undefined;
  let speaking: AgentId | undefined;

  const target = new Vector3();
  function placeCamera(t: number, dt: number): void {
    const shot = shotFor(mode, t);
    const rate = dt === 0 ? 1e9 : 1.6;
    dampVec(eye, shot.eye, rate, dt);
    dampVec(look, shot.target, rate, dt);
    camera.position.set(eye.x + pointer.x * 3, eye.y - pointer.y * 2, eye.z);
    camera.lookAt(target.set(look.x, look.y, look.z));
  }

  function resize(): void {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (w === 0 || h === 0) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 58 : 42; // phones see more of the city
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(() => {
    resize();
    if (still) frame(0);
  }).observe(canvas);
  resize();

  window.addEventListener("pointermove", (e) => {
    pointer.x = (e.clientX / window.innerWidth - 0.5) * 2;
    pointer.y = (e.clientY / window.innerHeight - 0.5) * 2;
  });

  // Animation.
  let last = performance.now();
  let clock = 0;
  const frameTimes: number[] = [];

  function update(dt: number): void {
    clock += dt;
    placeCamera(clock, still ? 0 : dt);
    for (const w of walkers) stepWalker(w, dt, gathered, speaking === w.id);
    for (const b of beacons) {
      const want = b.projectId === focused ? 1 : 0.3;
      b.level += (want - b.level) * Math.min(1, dt * 3 || 1);
      b.beam.opacity = b.level;
      b.sign.material.opacity = b.projectId === focused ? b.level : 0.55 * b.level;
      b.sign.scale.set(11 + b.level * 5, 2.75 + b.level * 1.25, 1);
    }
    traffic.step(dt);
  }

  function frame(dt: number): void {
    update(dt);
    pipeline.render();
  }

  // Watch the frame time and give up resolution, then bloom, before smoothness.
  function adapt(ms: number): void {
    frameTimes.push(ms);
    if (frameTimes.length < 90) return;
    const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
    frameTimes.length = 0;
    if (avg > 24 && pixelRatio > 1) {
      pixelRatio = 1;
      renderer.setPixelRatio(pixelRatio);
      resize();
    } else if (avg > 24 && bloomStrength.value > 0) {
      bloomStrength.value = 0;
    }
  }

  if (still) {
    frame(0);
  } else {
    renderer.setAnimationLoop(() => {
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (document.hidden) return;
      frame(dt);
      adapt(dt * 1000);
    });
  }
  onReady();

  const redraw = () => {
    if (still) frame(0);
  };

  return {
    focusProject(projectId) {
      const b = beacons.find((x) => x.projectId === projectId);
      if (!b) return;
      focused = projectId;
      gathered = false;
      mode = { kind: "landmark", x: b.landmark.x, z: b.landmark.z, h: b.landmark.h, angle: b.landmark.angle };
      redraw();
    },
    gather() {
      gathered = true;
      focused = undefined;
      mode = { kind: "plaza" };
      redraw();
    },
    speak(agentId) {
      speaking = agentId;
      redraw();
    },
    tour() {
      focused = undefined;
      gathered = false;
      mode = { kind: "tour" };
      redraw();
    },
    idle() {
      focused = undefined;
      gathered = false;
      speaking = undefined;
      mode = { kind: "orbit" };
      redraw();
    },
  };
}

// ── pieces ──────────────────────────────────────────────────────────────────

function sky(): Mesh {
  const mat = new MeshBasicNodeMaterial({ side: BackSide, fog: false, depthWrite: false });
  const dir = positionLocal.normalize();
  const h = dir.y;
  // A low sunset band under a deep night, with a few stars.
  const band = mix(color(0xb0605a), color(CITY.sunsetMid), smoothstep(-0.01, 0.05, h));
  const upper = mix(band, color(CITY.sunsetHigh), smoothstep(0.04, 0.16, h));
  const night = mix(upper, color(CITY.night), smoothstep(0.14, 0.45, h));
  const cell = floor(dir.mul(420));
  const star = step(0.9975, hash(cell.x.add(cell.y.mul(57.1)).add(cell.z.mul(113.7)))).mul(smoothstep(0.15, 0.5, h));
  mat.colorNode = night.add(vec3(star.mul(0.9)));
  return new Mesh(new SphereGeometry(600, 48, 24), mat);
}

function ground(extent: number): Mesh {
  const size = extent * 2 + 140;
  const mat = new MeshStandardNodeMaterial({ roughness: 0.55, metalness: 0.3 });
  const p = positionWorld.xz;
  // Halftone dots: denser and brighter near the streets and the plaza.
  const grid = fract(p.div(14)).sub(0.5).abs();
  const street = smoothstep(0.38, 0.5, max(grid.x, grid.y));
  const plaza = smoothstep(24, 6, length(p));
  const dots = length(fract(p.mul(1.4)).sub(0.5));
  const lightAmount = max(street.mul(0.55), plaza);
  const radius = lightAmount.mul(0.24).add(0.04);
  const dot = smoothstep(radius, radius.sub(0.06), dots);
  mat.colorNode = color(0x070d1a);
  mat.emissiveNode = mix(color(0x3a4a70), color(CITY.signal), plaza.mul(0.7)).mul(dot).mul(lightAmount.mul(1.7).add(0.2));
  const mesh = new Mesh(new PlaneGeometry(size, size), mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

function skyline(towers: ReturnType<typeof planCity>["towers"]): InstancedMesh {
  const geo = new BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const mat = new MeshStandardNodeMaterial({ roughness: 0.75, metalness: 0.35 });
  mat.colorNode = color(0x070d1a);

  // Windows: a grid on the walls in world units, lit at random per tower.
  const n = normalWorld;
  const along = select(abs(n.x).greaterThan(0.5), positionWorld.z, positionWorld.x);
  const cell = vec2(floor(along.mul(1.25)), floor(positionWorld.y.mul(0.9)));
  const inCell = vec2(fract(along.mul(1.25)), fract(positionWorld.y.mul(0.9)));
  const pane = step(0.3, inCell.x).mul(step(inCell.x, 0.7)).mul(step(0.32, inCell.y)).mul(step(inCell.y, 0.62));
  const seed = cell.x.mul(12.9898).add(cell.y.mul(78.233)).add(float(instanceIndex).mul(3.7));
  const r = hash(seed);
  const lit = step(0.83, r);
  const flicker = sin(time.mul(r.mul(3).add(0.5)).add(r.mul(40))).mul(0.15).add(0.85);
  const tint = mix(color(CITY.window), select(r.greaterThan(0.975), color(CITY.mint), color(CITY.signal)), step(0.93, r));
  const wall = step(abs(n.y), 0.5);
  // Rooftop edge glow so towers separate against the fog.
  const roof = step(0.5, n.y).mul(0.06);
  // Street light washing up the lower walls keeps each silhouette readable.
  const bounce = color(0x2a2f5a).mul(smoothstep(22, 0, positionWorld.y)).mul(wall).mul(0.35);
  mat.emissiveNode = tint.mul(pane.mul(lit).mul(wall).mul(flicker).mul(1.25)).add(color(CITY.signal).mul(roof)).add(bounce);

  const mesh = new InstancedMesh(geo, mat, towers.length);
  const o = new Object3D();
  towers.forEach((t, i) => {
    o.position.set(t.x, 0, t.z);
    o.scale.set(t.w, t.h, t.d);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

function landmark(scene: Scene, l: Landmark): Beacon {
  const project = projects.find((p) => p.id === l.projectId)!;
  const hue = PROJECT_COLOR[project.kind];

  const tower = new Mesh(new BoxGeometry(l.w, l.h, l.d), new MeshStandardNodeMaterial({ color: 0x0c1526, roughness: 0.4, metalness: 0.6 }));
  tower.position.set(l.x, l.h / 2, l.z);
  // Light strips up each corner.
  const stripMat = new MeshBasicNodeMaterial({ color: hue });
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    const strip = new Mesh(new BoxGeometry(0.18, l.h, 0.18), stripMat);
    strip.position.set(l.x + (sx * l.w) / 2, l.h / 2, l.z + (sz * l.d) / 2);
    scene.add(strip);
  }

  // A beam of light that brightens when the project is open.
  const beamMat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide });
  beamMat.colorNode = color(hue).mul(smoothstep(1, 0, uv().y).mul(smoothstep(0, 0.08, uv().y)).mul(0.45));
  beamMat.opacity = 0.3;
  const beam = new Mesh(new CylinderGeometry(0.5, 1.6, 120, 24, 1, true), beamMat);
  beam.position.set(l.x, l.h + 60, l.z);

  const sign = new Sprite(new SpriteMaterial({ map: signTexture(project.name, hue), transparent: true, depthWrite: false, fog: false }));
  sign.position.set(l.x, l.h + 6, l.z);
  sign.scale.set(11, 2.75, 1);

  scene.add(tower, beam, sign);
  return { projectId: l.projectId, beam: beamMat, sign, landmark: l, level: 0.3 };
}

function signTexture(text: string, hue: number): CanvasTexture {
  // "AFL: Agent Fight League" signs as "AFL".
  const label = text.split(":")[0]!.toUpperCase();
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const g = canvas.getContext("2d")!;
  const css = `#${hue.toString(16).padStart(6, "0")}`;
  g.fillStyle = "rgba(5,10,38,0.78)";
  g.fillRect(24, 48, 976, 160);
  g.strokeStyle = css;
  g.lineWidth = 6;
  g.strokeRect(24, 48, 976, 160);
  let size = 72;
  g.font = `${size}px "Silkscreen", monospace`;
  while (g.measureText(label).width > 900 && size > 24) {
    size -= 4;
    g.font = `${size}px "Silkscreen", monospace`;
  }
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.shadowColor = css;
  g.shadowBlur = 24;
  g.fillStyle = css;
  g.fillText(label, 512, 132);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

function walker(scene: Scene, id: AgentId, i: number, plan: ReturnType<typeof planCity>): Walker {
  const hue = AGENT_COLOR[id];
  const body = new Group();
  const shell = new MeshStandardNodeMaterial({ color: 0x1c2333, roughness: 0.35, metalness: 0.7, emissive: new Color(hue).multiplyScalar(0.07) });
  const torso = new Mesh(new CapsuleGeometry(0.42, 0.9, 6, 12), shell);
  torso.position.y = 1.1;
  const head = new Mesh(new BoxGeometry(0.72, 0.5, 0.6), shell);
  head.position.y = 2.05;
  const visor = new MeshBasicNodeMaterial({ color: hue });
  const eyes = new Mesh(new BoxGeometry(0.6, 0.13, 0.05), visor);
  eyes.position.set(0, 2.08, 0.31);
  const ringMat = new MeshBasicNodeMaterial({ color: hue, transparent: true, opacity: 0.0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
  const ring = new Mesh(new RingGeometry(1.0, 1.35, 48), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  const limbs = new MeshStandardNodeMaterial({ color: 0x2a3247, roughness: 0.4, metalness: 0.8 });
  for (const side of [-1, 1]) {
    const shoulder = new Mesh(new BoxGeometry(0.34, 0.3, 0.46), limbs);
    shoulder.position.set(side * 0.56, 1.6, 0);
    const arm = new Mesh(new BoxGeometry(0.16, 0.8, 0.16), limbs);
    arm.position.set(side * 0.62, 1.05, 0.06);
    arm.rotation.x = -0.25;
    body.add(shoulder, arm);
  }
  const antenna = new Mesh(new BoxGeometry(0.05, 0.4, 0.05), limbs);
  antenna.position.set(0.22, 2.5, 0);
  const tip = new Mesh(new BoxGeometry(0.12, 0.12, 0.12), visor);
  tip.position.set(0.22, 2.74, 0);
  body.add(torso, head, eyes, antenna, tip, ring);
  body.scale.setScalar(1.4);
  scene.add(body);

  // Each agent walks its own block until called to the plaza.
  const mid = Math.floor(plan.streets.length / 2);
  const offsets: Array<[number, number]> = [[-1, -1], [0, -1], [-1, 0], [0, 0], [1, -1], [-1, 1], [1, 0]];
  const [ox, oz] = offsets[i % offsets.length]!;
  const loop = streetLoop(plan, mid + ox - 1, mid + oz - 1);
  const a = (i / agents.length) * Math.PI * 2;
  return {
    id,
    body,
    visor,
    ring,
    loop,
    speed: 2.4 + (i % 3) * 0.5,
    progress: i * 7,
    seat: { x: Math.cos(a) * 7, y: 0, z: Math.sin(a) * 7 },
    glow: 0,
  };
}

const facing = new Vector3();

function stepWalker(w: Walker, dt: number, gathered: boolean, speaking: boolean): void {
  const b = w.body;
  let tx: number;
  let tz: number;
  if (gathered) {
    tx = w.seat.x;
    tz = w.seat.z;
    const dx = tx - b.position.x;
    const dz = tz - b.position.z;
    const dist = Math.hypot(dx, dz);
    const stepLen = Math.min(dist, w.speed * 3 * dt);
    if (dist > 0.01) {
      b.position.x += (dx / dist) * stepLen;
      b.position.z += (dz / dist) * stepLen;
      b.lookAt(facing.set(tx + dx, 0, tz + dz));
    } else {
      b.lookAt(facing.set(0, 0, 0));
    }
  } else {
    w.progress += w.speed * dt;
    const perimeter = w.loop.length * 14;
    const along = ((w.progress % perimeter) + perimeter) % perimeter;
    const seg = Math.floor(along / 14);
    const f = (along % 14) / 14;
    const [x0, z0] = w.loop[seg]!;
    const [x1, z1] = w.loop[(seg + 1) % w.loop.length]!;
    tx = x0 + (x1 - x0) * f;
    tz = z0 + (z1 - z0) * f;
    // Ease into the route after leaving the plaza.
    const k = Math.min(1, dt * 2.5);
    b.position.x += (tx - b.position.x) * k;
    b.position.z += (tz - b.position.z) * k;
    b.lookAt(facing.set(x1, 0, z1));
  }
  b.position.y = Math.abs(Math.sin(w.progress * 2.2)) * 0.12;
  w.glow += ((speaking ? 1 : 0) - w.glow) * Math.min(1, dt * 6 || 1);
  (w.ring.material as MeshBasicNodeMaterial).opacity = w.glow * 0.9;
  w.ring.scale.setScalar(1 + w.glow * 0.4 + Math.sin(performance.now() / 180) * 0.06 * w.glow);
  w.visor.color.setHex(AGENT_COLOR[w.id]).multiplyScalar(1 + w.glow * 3);
}

/** Light trails gliding above the streets. */
function makeTraffic(scene: Scene, streets: readonly number[]): { step(dt: number): void } {
  const count = 140;
  const mat = new MeshBasicNodeMaterial();
  const r0 = hash(float(instanceIndex).mul(1.7));
  mat.colorNode = select(r0.greaterThan(0.5), color(0xff8a5c), color(0xbfe9ff)).mul(2.2);
  const mesh = new InstancedMesh(new BoxGeometry(0.25, 0.18, 2.4), mat, count);
  const lanes = Array.from({ length: count }, (_, i) => {
    const street = streets[(i * 7) % streets.length]!;
    return {
      alongX: i % 2 === 0,
      street: street + (i % 4 < 2 ? -0.9 : 0.9),
      height: 6 + ((i * 13) % 9) * 2.2,
      pos: ((i * 37) % 180) - 90,
      speed: (i % 4 < 2 ? 1 : -1) * (10 + (i % 5) * 3),
    };
  });
  const o = new Object3D();
  scene.add(mesh);
  return {
    step(dt) {
      lanes.forEach((l, i) => {
        l.pos += l.speed * dt;
        if (l.pos > 95) l.pos -= 190;
        if (l.pos < -95) l.pos += 190;
        if (l.alongX) {
          o.position.set(l.pos, l.height, l.street);
          o.rotation.set(0, Math.PI / 2, 0);
        } else {
          o.position.set(l.street, l.height, l.pos);
          o.rotation.set(0, 0, 0);
        }
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Slow data motes drifting up through the city. */
function motes(): Mesh {
  const count = 900;
  const mat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending });
  const i = float(instanceIndex);
  const rx = hash(i.mul(0.71)).sub(0.5).mul(200);
  const rz = hash(i.mul(1.31)).sub(0.5).mul(200);
  const rise = fract(hash(i.mul(2.17)).add(time.mul(0.015)));
  mat.positionNode = positionLocal.add(vec3(rx, rise.mul(70), rz));
  mat.colorNode = mix(color(0x5ee6ff), color(CITY.signal), step(0.7, hash(i.mul(3.3)))).mul(smoothstep(0, 0.15, rise).mul(smoothstep(1, 0.7, rise)));
  const mesh = new InstancedMesh(new BoxGeometry(0.07, 0.07, 0.07), mat, count);
  mesh.frustumCulled = false;
  return mesh;
}
