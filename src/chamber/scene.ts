// The sculpture panel beside the hero: one featured project at a time, drawn
// in lines of light. Each sculpture is POINTS particles simulated on the GPU.
// When the project changes they let go of the old lines, swirl, and settle on
// the new ones in a wave, each point a moment after the last.
//
// The look comes from a few rules: points sit on lines, not in volumes; a few
// are large and bright and most are fine dust (a power law, not an average);
// everything drifts a little through a noise field so the drawing breathes;
// and bloom does the glow, not big sprites.

import { AdditiveBlending, Color, PerspectiveCamera, RenderPipeline, Scene, Sprite, SpriteNodeMaterial, WebGPURenderer, type StorageInstancedBufferAttribute } from "three/webgpu";
import { Fn, float, hash, instanceIndex, instancedArray, length, mix, mx_noise_vec3, pass, screenUV, smoothstep, time, uniform, uv, vec3 } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { damp } from "../motion";
import { HALO, POINTS, sculpture } from "./shapes";

/** The one accent, shared with the page. */
export const ACCENT = 0x8b7bff;

export interface Panel {
  show(projectId: string): void;
  /** Stop drawing while the panel is off screen. */
  setVisible(visible: boolean): void;
}

export interface PanelOptions {
  readonly canvas: HTMLCanvasElement;
  readonly still: boolean;
}

/** How long the wave of arriving points takes to cross the sculpture. */
const ARRIVE_SECONDS = 1.8;

export async function createPanel({ canvas, still }: PanelOptions): Promise<Panel> {
  const renderer = new WebGPURenderer({ canvas, antialias: false, alpha: true, powerPreference: "high-performance" });
  await renderer.init();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 100);

  // Points start as a loose sphere of dust.
  const start = new Float32Array(POINTS * 3);
  for (let i = 0; i < POINTS; i++) {
    const z = Math.random() * 2 - 1;
    const a = Math.random() * Math.PI * 2;
    const r = 2 + Math.random() * 3;
    const ring = Math.sqrt(1 - z * z) * r;
    start[i * 3] = Math.cos(a) * ring;
    start[i * 3 + 1] = z * r;
    start[i * 3 + 2] = Math.sin(a) * ring;
  }
  const positions = instancedArray(start, "vec3");
  const velocities = instancedArray(POINTS, "vec3");
  const targets = instancedArray(new Float32Array(start), "vec3");

  const dt = uniform(0);
  const since = uniform(100); // seconds since the last change of shape

  const simulate = Fn(() => {
    const p = positions.element(instanceIndex);
    const v = velocities.element(instanceIndex);
    const t = targets.element(instanceIndex);
    // Each point is called home a moment after its neighbour, top to bottom,
    // so the new shape draws itself in a wave instead of popping.
    const delay = hash(instanceIndex).mul(0.5).add(t.y.mul(-0.09).add(0.33)).mul(ARRIVE_SECONDS);
    const home = smoothstep(delay, delay.add(0.7), since);
    // A loose point (one of the halo) drifts further than one on a line.
    const loose = hash(instanceIndex.add(7)).lessThan(HALO).select(float(1), float(0));
    const flow = mx_noise_vec3(p.mul(0.35).add(vec3(0, time.mul(0.07), time.mul(0.05))));
    const breathe = flow.mul(mix(float(0.035), float(0.22), loose));
    // On the way, points swirl around the vertical axis.
    const swirl = vec3(p.z.negate(), 0, p.x).mul(float(1).sub(home).mul(1.6));
    const goal = t.add(breathe);
    const pull = mix(float(0.4), float(16), home);
    const vel = v
      .add(goal.sub(p).mul(pull).mul(dt))
      .add(swirl.add(flow.mul(1.5)).mul(float(1).sub(home)).mul(dt))
      .mul(mix(float(0.985), float(0.84), home));
    v.assign(vel);
    p.assign(p.add(vel.mul(dt)));
  })().compute(POINTS);

  const mat = new SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending });
  mat.positionNode = positions.toAttribute();
  // Power law: most points are fine, a few are large and bright.
  const rank = hash(instanceIndex.add(3));
  const big = rank.pow(14);
  mat.scaleNode = float(0.014).add(big.mul(0.06));
  const twinkle = hash(instanceIndex.add(11)).mul(6.28).add(time.mul(1.7)).sin().mul(0.25).add(0.75);
  const accent = new Color(ACCENT);
  const isAccent = hash(instanceIndex.add(5)).lessThan(0.09);
  const tint = isAccent.select(vec3(accent.r, accent.g, accent.b).mul(1.6), vec3(0.78, 0.82, 0.95));
  // A slow band of light rises through the drawing.
  const y = targets.toAttribute().y;
  const scan = y.mul(0.9).sub(time.mul(0.8)).sin().mul(0.5).add(0.5).pow(10).mul(1.4);
  mat.colorNode = tint.mul(big.mul(2.2).add(0.22).add(scan.mul(0.6))).mul(twinkle);
  mat.opacityNode = smoothstep(0.5, 0.0, length(uv().sub(0.5))).mul(0.9);
  const points = new Sprite(mat);
  points.count = POINTS;
  points.frustumCulled = false;
  scene.add(points);

  const pipeline = new RenderPipeline(renderer);
  const scenePass = pass(scene, camera);
  const color = scenePass.getTextureNode("output");
  const glow = bloom(color, 0.55, 0.25, 0.3);
  const fade = smoothstep(0.75, 0.35, length(screenUV.sub(0.5)));
  pipeline.outputNode = color.add(glow).mul(fade);

  function resize(): void {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    pointer.ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
  });
  canvas.addEventListener("pointerleave", () => {
    pointer.tx = 0;
    pointer.ty = 0;
  });

  let clock = 0;
  let last = performance.now();
  let visible = true;

  function frame(step: number): void {
    clock += step;
    since.value += step;
    dt.value = step;
    renderer.compute(simulate);
    pointer.x = damp(pointer.x, pointer.tx, 3, step);
    pointer.y = damp(pointer.y, pointer.ty, 3, step);
    // A slow sway shows the depth of the lines; it never turns a shape edge-on.
    const sway = Math.sin(clock * 0.18) * 0.5 + pointer.x * 0.35;
    const distance = camera.aspect < 0.9 ? 21 : 18;
    camera.position.set(Math.sin(sway) * distance, 1.2 - pointer.y * 1.5, Math.cos(sway) * distance);
    camera.lookAt(0, 0, 0);
    pipeline.render();
  }

  function morphTo(id: string): void {
    const attr = targets.value as StorageInstancedBufferAttribute;
    (attr.array as Float32Array).set(sculpture(id));
    attr.needsUpdate = true;
    since.value = 0;
  }

  if (still) {
    // Reduced motion: settle each shape at once and draw only on change.
    return {
      show(id) {
        morphTo(id);
        for (let i = 0; i < 150; i++) frame(1 / 30);
      },
      setVisible() {},
    };
  }

  renderer.setAnimationLoop(() => {
    const now = performance.now();
    const step = Math.min((now - last) / 1000, 1 / 20);
    last = now;
    if (visible && !document.hidden) frame(step);
  });

  return {
    show: morphTo,
    setVisible(on) {
      visible = on;
      last = performance.now();
    },
  };
}
