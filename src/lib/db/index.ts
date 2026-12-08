import { drizzle } from "drizzle-orm/postgres-js";
import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString =
  process.env.DATABASE_URL ||
  "postgres://signalreach:signalreach@127.0.0.1:5432/signalreach";

const globalForDb = globalThis as unknown as {
  pg?: ReturnType<typeof postgres>;
  db?: ReturnType<typeof drizzle<typeof schema>>;
};

function createClient() {
  return postgres(connectionString, {
    max: 10,
    idle_timeout: 20,
    connect_timeout: 30,
  });
}

export const pg = globalForDb.pg ?? createClient();
export const db = globalForDb.db ?? drizzle(pg, { schema });

if (process.env.NODE_ENV !== "production") {
  globalForDb.pg = pg;
  globalForDb.db = db;
}

export async function migrate() {
  const dir = path.join(process.cwd(), "src/lib/db/migrations");
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    const sql = fs.readFileSync(path.join(dir, file), "utf8");
    await pg.unsafe(sql);
  }
}
