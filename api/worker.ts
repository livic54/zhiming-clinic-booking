// Cloudflare Workers 入口。
// - /api/*        → Hono（tRPC + 日志汇）
// - 其余          → 静态资源（dist/public，由 Vite 构建；SPA 回退见 wrangler.toml）
// - scheduled     → Cron：定时发送到期预约提醒
import app from "./boot";
import { setBindings, type WorkerBindings } from "./lib/runtime";
import { processDueReminders } from "./lib/reminders";
import { log } from "./lib/logger";
import type { ExecutionContext } from "hono";

// 直接通过 REST API 上传的静态资产偶尔会拿到 application/octet-stream，
// Safari 会把首页当成文件下载。这里按扩展名兜底修正 Content-Type。
const MIME_BY_EXT: Record<string, string> = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  mjs: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  json: "application/json; charset=utf-8",
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  ico: "image/x-icon",
  woff: "font/woff",
  woff2: "font/woff2",
  ttf: "font/ttf",
  mp4: "video/mp4",
  webm: "video/webm",
  txt: "text/plain; charset=utf-8",
  map: "application/json; charset=utf-8",
  webmanifest: "application/manifest+json",
};

function withFixedContentType(res: Response, pathname: string): Response {
  const ct = res.headers.get("content-type");
  if (ct && ct !== "application/octet-stream") return res;
  let ext = pathname.split(".").pop()?.toLowerCase() ?? "";
  if (!ext || ext === pathname || pathname.endsWith("/")) ext = "html";
  const mime = MIME_BY_EXT[ext] ?? "text/html; charset=utf-8";
  const headers = new Headers(res.headers);
  headers.set("content-type", mime);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

export default {
  async fetch(request: Request, env: WorkerBindings, ctx: ExecutionContext): Promise<Response> {
    setBindings(env);
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      return app.fetch(request, env, ctx);
    }
    const res = await env.ASSETS.fetch(request).catch(() => null);
    if (res && res.status !== 404) return withFixedContentType(res, url.pathname);
    // SPA 回退：无扩展名路径回退到首页（wrangler.toml 的 not_found_handling 之外的兜底）
    if (!/\.[a-z0-9]+$/i.test(url.pathname)) {
      const idx = await env.ASSETS.fetch(new Request(new URL("/", request.url), request));
      return withFixedContentType(idx, "/index.html");
    }
    return res ?? new Response("Not Found", { status: 404 });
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
