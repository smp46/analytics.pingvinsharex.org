import { handleAggregates } from "./handlers/aggregates";
import { handleReport, ReportEnv } from "./handlers/report";
import { runDaily } from "./storage";

export default {
  async fetch(request: Request, env: ReportEnv): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/v1/report") return handleReport(request, env);
    if (pathname.startsWith("/v1/aggregates")) return handleAggregates(request, env.KV);
    return new Response(null, { status: 404 });
  },
  async scheduled(controller: ScheduledController, env: ReportEnv): Promise<void> {
    await runDaily(env.KV, controller.scheduledTime);
  },
} satisfies ExportedHandler<ReportEnv>;
