import "dotenv/config";
import { defineConfig } from "drizzle-kit";

// 说明：D1 的正式建表走 wrangler 的 migrations（./migrations 目录），
// drizzle-kit 只在你想用 ORM 重新生成迁移 SQL 时使用。
export default defineConfig({
  schema: "./db/schema.ts",
  out: "./db/migrations",
  dialect: "sqlite",
});
