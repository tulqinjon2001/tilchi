/**
 * Save the database (and locally stored uploads) to a folder outside the project:
 *   pnpm --filter @tilchi/db backup
 * Settings: BACKUP_DIR (default ~/tilchi-backups), BACKUP_KEEP_DAYS (default 14), PG_DUMP (path to pg_dump).
 * The folder holds personal data: keep it private and out of cloud-synced folders.
 */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

function databaseUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const file = path.join(here, "../.env");
  const line = existsSync(file) ? readFileSync(file, "utf8").split(/\r?\n/).find((l) => l.startsWith("DATABASE_URL=")) : undefined;
  if (!line) throw new Error("DATABASE_URL topilmadi (packages/db/.env yoki muhit o‘zgaruvchisi)");
  return line.slice("DATABASE_URL=".length).replace(/^["']|["']$/g, "");
}

/** pg_dump must not be older than the server, so the newest installed one is picked on Windows. */
function pgDump(): string {
  if (process.env.PG_DUMP) return process.env.PG_DUMP;
  const root = "C:/Program Files/PostgreSQL";
  if (process.platform === "win32" && existsSync(root)) {
    const newest = readdirSync(root).filter((v) => existsSync(`${root}/${v}/bin/pg_dump.exe`)).sort((a, b) => Number(b) - Number(a))[0];
    if (newest) return `${root}/${newest}/bin/pg_dump.exe`;
  }
  return "pg_dump";
}

const url = new URL(databaseUrl());
const dir = path.resolve(process.env.BACKUP_DIR || path.join(homedir(), "tilchi-backups"));
const keepDays = Number(process.env.BACKUP_KEEP_DAYS || 14);
mkdirSync(dir, { recursive: true });

const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-");
const file = path.join(dir, `tilchi-${stamp}.dump`);
const schema = url.searchParams.get("schema");
const run = spawnSync(
  pgDump(),
  [
    "--format=custom", `--file=${file}`, `--host=${url.hostname}`, `--port=${url.port || 5432}`,
    `--username=${decodeURIComponent(url.username)}`, "--no-password", ...(schema ? [`--schema=${schema}`] : []),
    decodeURIComponent(url.pathname.slice(1)),
  ],
  // The password goes through the environment so it never shows in the process list.
  { stdio: "inherit", env: { ...process.env, PGPASSWORD: decodeURIComponent(url.password) } },
);
if (run.error || run.status !== 0) {
  rmSync(file, { force: true });
  console.error(run.error ? `pg_dump ishga tushmadi: ${run.error.message}. PG_DUMP o‘zgaruvchisida yo‘lini bering.` : "Zaxira nusxa olinmadi.");
  process.exit(1);
}
console.log(`Baza: ${file} (${Math.round(statSync(file).size / 1024)} KB)`);

const uploads = path.join(here, "../../../apps/web/.storage");
if ((process.env.STORAGE_DRIVER ?? "local") === "local" && existsSync(uploads)) {
  cpSync(uploads, path.join(dir, "files"), { recursive: true });
  console.log(`Yuklangan fayllar: ${path.join(dir, "files")}`);
}

// Deleted accounts must leave the backups too, so old ones go. The one just made always stays.
const oldest = Date.now() - keepDays * 864e5;
for (const name of readdirSync(dir)) {
  const full = path.join(dir, name);
  if (/^tilchi-[\d-]+\.dump$/.test(name) && full !== file && statSync(full).mtimeMs < oldest) {
    rmSync(full);
    console.log(`Eski nusxa o‘chirildi: ${name}`);
  }
}
