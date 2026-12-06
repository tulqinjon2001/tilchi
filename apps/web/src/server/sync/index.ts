import { applyOps } from "./apply";
import { pullState } from "./pull";
import type { SyncResponse } from "@/lib/sync/ops";

/** Push (optional) then pull, in one round trip. Caller has already authorized profileId. */
export async function runSync(
  profileId: string,
  body: { ops: unknown[]; since?: string | null },
  now = new Date(),
): Promise<SyncResponse> {
  const results = await applyOps(profileId, body.ops, now);
  const pull = await pullState(profileId, body.since ? new Date(body.since) : null, now);
  return { results, pull };
}
