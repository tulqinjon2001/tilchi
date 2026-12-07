"use client";
import { useEffect, useState, type DependencyList } from "react";
import { liveQuery } from "dexie";

/** Re-run a Dexie query whenever the tables it read change. Undefined until the first result. */
export function useLive<T>(query: () => Promise<T>, deps: DependencyList): T | undefined {
  const [value, setValue] = useState<T>();
  useEffect(() => {
    setValue(undefined);
    const sub = liveQuery(query).subscribe({ next: (v) => setValue(() => v), error: () => {} });
    return () => sub.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return value;
}
