import { claudeAnswer } from "./claude";
import { handle, type Env } from "./handler";

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handle(request, env, claudeAnswer);
  },
} satisfies ExportedHandler<Env>;
