/**
 * ai-client.ts — Moonshot API 客户端（OpenAI 兼容协议）
 *
 * 原版走 Kimi 平台注入的网关（KIMI_AGENTGW_*），离开平台即失效。
 * 自部署版本直连 Moonshot 开放平台：
 *   MOONSHOT_API_KEY — 平台申请的 API Key（仅服务端，禁止下发浏览器）
 *   MOONSHOT_MODEL   — 可选，默认 kimi-k2-0905-preview
 *
 * 对话本身用预装的 AI SDK（`ai` + `@ai-sdk/openai-compatible`），
 * 见 booking-router.ts 的 chat mutation。
 */

import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { env } from "../lib/env";

// ---------- 错误类型（调用方直接分支，不必再解 HTTP 码） ----------

export class AiUnavailable extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiUnavailable";
  }
}

export class ContentRejected extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ContentRejected";
  }
}

export class AiMisconfigured extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiMisconfigured";
  }
}

export class AiInvalidRequest extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiInvalidRequest";
  }
}

export class AiTransient extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiTransient";
  }
}

export interface ModelInfo {
  id: string;
  displayName?: string;
}

export interface ModelList {
  models: ModelInfo[];
  defaultModelId: string;
}

interface ErrorBody {
  error?: { type?: string; message?: string; code?: string };
  message?: string;
}

// ---------- 配置 ----------

const MOONSHOT_BASE_URL = "https://api.moonshot.cn/v1";

function apiKey(): string {
  if (!env.moonshotApiKey) {
    throw new AiMisconfigured(
      "MOONSHOT_API_KEY 未配置。用 wrangler secret put MOONSHOT_API_KEY 设置后重试。",
    );
  }
  return env.moonshotApiKey;
}

/** 配置一次，覆盖 generateText / streamText 及 SDK 重试。 */
export function createKimiGateway() {
  return createOpenAICompatible({
    name: "moonshot",
    baseURL: MOONSHOT_BASE_URL,
    apiKey: apiKey(),
    includeUsage: true,
  });
}

/**
 * 模型清单。Moonshot 提供 /models 接口，但为省一次往返，直接返回配置的默认模型；
 * 需要换模型时设 MOONSHOT_MODEL 环境变量即可。
 */
export async function listModels(): Promise<ModelList> {
  apiKey(); // 未配置时尽早报 AiMisconfigured
  return {
    models: [{ id: env.moonshotModel }],
    defaultModelId: env.moonshotModel,
  };
}

// ---------- 错误映射 ----------

export function mapAiError(status: number, body: ErrorBody | undefined, raw: string): Error {
  const type = body?.error?.type ?? "";
  const detail = body?.error?.message ?? body?.message ?? raw.slice(0, 300);

  if (type.includes("content") || type.includes("moderation")) {
    return new ContentRejected(detail || "内容被拒绝");
  }
  switch (status) {
    case 401:
      return new AiMisconfigured("MOONSHOT_API_KEY 无效或已过期");
    case 402:
      return new AiUnavailable("Moonshot 账户余额不足，请充值");
    case 400:
      return new AiInvalidRequest(detail || "请求参数非法");
    case 403:
      return new ContentRejected(detail || "内容被拒绝");
    case 429:
      return new AiTransient("请求过于频繁，稍后重试");
    case 408:
    case 424:
      return new AiTransient(detail || "上游暂时不可用，稍后重试");
    default:
      if (status >= 500) return new AiTransient("服务繁忙，请稍后再试");
      return new AiInvalidRequest(detail || `请求失败（HTTP ${status}）`);
  }
}

/** 把 AI SDK 抛出的错误归类成上面的类型。本函数不重试。 */
export function classifyAiError(err: unknown): Error {
  if (
    err instanceof AiUnavailable ||
    err instanceof ContentRejected ||
    err instanceof AiMisconfigured ||
    err instanceof AiInvalidRequest ||
    err instanceof AiTransient
  ) {
    return err;
  }

  const anyErr = err as {
    status?: number;
    statusCode?: number;
    response?: { status?: number; body?: unknown };
    data?: unknown;
    error?: unknown;
    message?: string;
    responseBody?: unknown;
  };

  const status = anyErr?.status ?? anyErr?.statusCode ?? anyErr?.response?.status;
  let body: ErrorBody | undefined;
  const rawBody =
    anyErr?.response?.body ?? anyErr?.data ?? anyErr?.error ?? anyErr?.responseBody;
  if (rawBody && typeof rawBody === "object") {
    body = rawBody as ErrorBody;
  } else if (typeof rawBody === "string") {
    try {
      body = JSON.parse(rawBody) as ErrorBody;
    } catch {
      body = undefined;
    }
  }

  if (typeof status === "number") {
    return mapAiError(status, body, typeof rawBody === "string" ? rawBody : "");
  }

  return new AiTransient(anyErr?.message || "AI 调用失败，请稍后重试");
}

/** 该错误是否值得重试（只有 AiTransient 是） */
export function isRetryableAiError(err: unknown): boolean {
  return err instanceof AiTransient;
}
