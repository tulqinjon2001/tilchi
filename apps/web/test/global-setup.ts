import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@tilchi/db";

function envFromFile(): string | undefined {
  const f = path.resolve(__dirname, "../.env.local");
  if (!existsSync(f)) return undefined;
  const m = readFileSync(f, "utf8").match(/^DATABASE_URL=(.+)$/m);
  return m?.[1]?.trim().replace(/^["']|["']$/g, "");
}

/** Creates a throwaway Postgres schema, migrates it, and drops it afterwards. */
export default async function setup() {
  const base = process.env.DATABASE_URL ?? envFromFile();
  if (!base) throw new Error("DATABASE_URL is required for integration tests (apps/web/.env.local or env)");

  const schema = `test_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const url = new URL(base);
  url.searchParams.set("schema", schema);
  process.env.DATABASE_URL = url.toString(); // workers inherit this

  execSync("pnpm exec prisma migrate deploy", {
    cwd: path.resolve(__dirname, "../../../packages/db"),
    env: { ...process.env },
    stdio: "pipe",
  });

  return async () => {
    const admin = new PrismaClient({ datasources: { db: { url: base } } });
    await admin.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await admin.$disconnect();
  };
}
