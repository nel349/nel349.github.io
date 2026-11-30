// What the terminal can ask of the 3D city. The city loads after the terminal,
// and may not load at all (no WebGL, reduced motion), so every caller treats it
// as optional.

import type { AgentId } from "../data/agents";

export interface World {
  /** Fly to a project's tower and light it. */
  focusProject(projectId: string): void;
  /** Bring the agents to the plaza for a conversation. */
  gather(): void;
  /** Light the agent who is speaking. */
  speak(agentId: AgentId): void;
  /** Slow fly-over of the whole city. */
  tour(): void;
  /** Back to the resting orbit. */
  idle(): void;
}
