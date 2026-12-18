// Cloudflare Workers 运行时绑定容器。
// Worker 入口在每个 fetch / scheduled 事件开始时调用 setBindings(env)，
// 之后任何模块都能像读环境变量一样读取绑定（vars、secrets、D1 等）。
// 本地 vite 开发服务器没有绑定，回落到 process.env（见 lib/env.ts）。

export interface WorkerBindings {
  DB: D1Database;
  ASSETS: { fetch: (req: Request) => Promise<Response> };
  APP_ID?: string;
  APP_SECRET?: string;
  MOONSHOT_API_KEY?: string;
  MOONSHOT_MODEL?: string;
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_AUTH_TOKEN?: string;
  TWILIO_FROM?: string;
  [key: string]: unknown;
}

// 最小 D1 类型声明，避免引入 @cloudflare/workers-types 依赖。
export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = unknown>(colName?: string): Promise<T | null>;
  run<T = unknown>(): Promise<T>;
  all<T = unknown>(): Promise<{ results: T[] }>;
  raw<T = unknown[]>(): Promise<T[]>;
}
export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<{ results: T[] }[]>;
  exec(query: string): Promise<unknown>;
}

let bindings: WorkerBindings | null = null;

export function setBindings(env: WorkerBindings): void {
  bindings = env;
}

export function getBindings(): WorkerBindings | null {
  return bindings;
}

// 读取一个文本型环境值：优先 Workers 绑定，其次 process.env（本地 dev）。
export function readRuntimeEnv(name: string): string | undefined {
  const fromBindings = bindings?.[name];
  if (typeof fromBindings === "string" && fromBindings !== "") return fromBindings;
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  const fromProcess = proc?.env?.[name];
  return fromProcess !== undefined && fromProcess !== "" ? fromProcess : undefined;
}
