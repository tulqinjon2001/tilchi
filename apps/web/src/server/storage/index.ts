import { localStorage } from "./local";
import { r2Storage } from "./r2";
import type { StorageProvider } from "./types";

let instance: StorageProvider | undefined;

/** STORAGE_DRIVER=local (default, dev) or r2 (needs R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET). */
export function getStorage(): StorageProvider {
  if (instance) return instance;
  if ((process.env.STORAGE_DRIVER ?? "local") === "r2") {
    const e = process.env;
    const miss = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"].filter((k) => !e[k]);
    if (miss.length) throw new Error(`STORAGE_DRIVER=r2 but missing: ${miss.join(", ")}`);
    instance = r2Storage({ accountId: e.R2_ACCOUNT_ID!, accessKeyId: e.R2_ACCESS_KEY_ID!, secretAccessKey: e.R2_SECRET_ACCESS_KEY!, bucket: e.R2_BUCKET! });
  } else {
    instance = localStorage();
  }
  return instance;
}
