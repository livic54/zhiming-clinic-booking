// Cloudflare Workers 入口。
// - /api/*        → Hono（tRPC + 日志汇）
// - 其余          → 静态资源（dist/public，由 Vite 构建；SPA 回退见 wrangler.toml）
// - scheduled     → Cron：定时发送到期预约提醒
import app from "./boot";
import { setBindings, type WorkerBindings } from "./lib/runtime";
import { processDueReminders } from "./lib/reminders";
import { log } from "./lib/logger";
import type { ExecutionContext } from "hono";

export default {
  async fetch(request: Request, env: WorkerBindings, ctx: ExecutionContext): Promise<Response> {
    setBindings(env);
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      return app.fetch(request, env, ctx);
    }
    return env.ASSETS.fetch(request);
  },

  async scheduled(_event: unknown, env: WorkerBindings, ctx: ExecutionContext): Promise<void> {
    setBindings(env);
    ctx.waitUntil(
      processDueReminders()
        .then((sent) => {
          if (sent > 0) log.info("cron: due reminders sent", { sent });
        })
        .catch((err) => {
          log.error("cron: processDueReminders failed", {
            error: err instanceof Error ? err.message : String(err),
          });
        }),
    );
  },
};
