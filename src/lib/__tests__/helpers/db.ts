import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "../../../db/schema";

/** Postgres en memoria con las migraciones reales de `drizzle/`. */
export async function createTestDb() {
  const client = new PGlite();
  for (const file of readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort()) {
    await client.exec(readFileSync(`drizzle/${file}`, "utf8"));
  }
  return { db: drizzle(client, { schema }), client, close: () => client.close() };
}

export type TestDb = Awaited<ReturnType<typeof createTestDb>>;
