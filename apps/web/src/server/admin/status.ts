import { canAccess } from "./roles";

export type Status = "DRAFT" | "REVIEW" | "PUBLISHED" | "ARCHIVED";

/**
 * Edition lifecycle. PUBLISHED content is immutable: later edits are made on a new edition
 * version, so learners' progress (tied to the exact edition they enrolled in) never breaks.
 */
const ALLOWED: Record<Status, Status[]> = {
  DRAFT: ["REVIEW"],
  REVIEW: ["DRAFT", "PUBLISHED"],
  PUBLISHED: ["ARCHIVED"],
  ARCHIVED: [],
};

export function canTransition(from: Status, to: Status, role: string | undefined): boolean {
  if (!ALLOWED[from].includes(to)) return false;
  // Going live and archiving are admin decisions; moving work between draft and review is staff work.
  return canAccess(role, to === "PUBLISHED" || to === "ARCHIVED" ? "admin" : "staff");
}

/** Content of an edition may be edited only before it goes live. */
export const isEditable = (status: Status) => status === "DRAFT" || status === "REVIEW";
