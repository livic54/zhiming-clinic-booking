// Structured logger — Cloudflare Workers 版本。
// 原版会把日志同时写到 /tmp 文件（供构建期调试），Workers 没有可写文件系统，
// 这里只保留 stdout 输出（Cloudflare 面板的 Workers Logs / wrangler tail 可见）。
// API 保持不变：log.info / log.warn / log.error / appendLine，
// 调用方（boot、clientlog、middleware）无需改动。
import { currentRequestId } from "./requestcontext";
import { scrubCtx, scrubValue } from "./scrub";

type Level = "debug" | "info" | "warn" | "error";

// Reserved fields the caller must not be able to override from ctx.
const RESERVED_KEYS = new Set(["ts", "level", "msg", "requestId"]);

function write(level: Level, msg: string, ctx?: Record<string, unknown>): void {
  let line: string;
  try {
    const requestId = currentRequestId();
    const extra = Object.fromEntries(
      Object.entries(scrubCtx(ctx) ?? {}).filter(([k]) => !RESERVED_KEYS.has(k))
    );
    line = JSON.stringify({
      ts: new Date().toISOString(),
      level,
      ...(requestId ? { requestId } : {}),
      msg: scrubValue(msg),
      ...extra,
    });
  } catch {
    return;
  }
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

// 浏览器日志汇入口（/api/log 经由 clientlog.ts 调用），与服务器日志同形状输出。
export function appendLine(line: string): void {
  console.log(line);
}

export const log = {
  debug: (msg: string, ctx?: Record<string, unknown>) => write("debug", msg, ctx),
  info: (msg: string, ctx?: Record<string, unknown>) => write("info", msg, ctx),
  warn: (msg: string, ctx?: Record<string, unknown>) => write("warn", msg, ctx),
  error: (msg: string, ctx?: Record<string, unknown>) => write("error", msg, ctx),
};
