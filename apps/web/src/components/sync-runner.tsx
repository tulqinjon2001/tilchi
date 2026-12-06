"use client";
import { useEffect } from "react";
import { getDb } from "@/lib/offline/db";
import { startSyncLoop } from "@/lib/offline/sync";

/** Starts background sync for the active profile; renders nothing. */
export function SyncRunner({ profileId }: { profileId: string }) {
  useEffect(() => startSyncLoop(getDb(profileId), profileId), [profileId]);
  return null;
}
