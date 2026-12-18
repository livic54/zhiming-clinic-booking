import { readRuntimeEnv } from "./runtime";

function required(name: string): string {
  const value = readRuntimeEnv(name);
  if (!value && readRuntimeEnv("NODE_ENV") === "production") {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value ?? "";
}

export const env = {
  // 仅用于 JWT 会话签名与签发标记，自部署后不再依赖任何平台设施
  appId: readRuntimeEnv("APP_ID") || "clinic",
  appSecret: required("APP_SECRET"),
  isProduction:
    readRuntimeEnv("NODE_ENV") === "production" ||
    // Workers 上没有 NODE_ENV 时按生产处理（本地 wrangler dev 会带 .dev.vars / vars）
    typeof (globalThis as { process?: unknown }).process === "undefined",
  moonshotApiKey: readRuntimeEnv("MOONSHOT_API_KEY") ?? "",
  moonshotModel: readRuntimeEnv("MOONSHOT_MODEL") || "kimi-k3",
};
