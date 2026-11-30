import { claudeAnswer } from "./claude";
import { handle, type Env } from "./handler";
import { workersAiAnswer } from "./workers-ai";

const workersAi = workersAiAnswer();

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handle(request, env, env.PROVIDER === "claude" ? claudeAnswer : workersAi);
  },
} satisfies ExportedHandler<Env>;
