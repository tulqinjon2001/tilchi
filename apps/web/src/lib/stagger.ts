import type { CSSProperties } from "react";

/** The --i custom property that staggers a group of entrances. */
export const stagger = (i: number) => ({ "--i": i }) as CSSProperties;
