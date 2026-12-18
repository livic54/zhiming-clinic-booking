import { drizzle } from "drizzle-orm/d1";
import * as schema from "../../db/schema";
import * as relations from "../../db/relations";
import { getBindings } from "../lib/runtime";

const fullSchema = { ...schema, ...relations };

let instance: ReturnType<typeof drizzle<typeof fullSchema>> | undefined;

export function getDb() {
  if (!instance) {
    const db = getBindings()?.DB;
    if (!db) {
      throw new Error(
        "D1 database binding (DB) not found. Run through wrangler (dev/deploy), or check wrangler.toml d1_databases binding.",
      );
    }
    instance = drizzle(db, { schema: fullSchema });
  }
  return instance;
}
