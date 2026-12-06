/**
 * Who may do what in the admin panel.
 *  - STAFF (EDITOR or ADMIN): structure, lesson content, words, AI guides, AI evals.
 *  - ADMIN only: licenses, rights holders, publishing, deleting, user roles.
 */
export type RoleName = "USER" | "EDITOR" | "ADMIN";
export type AccessLevel = "staff" | "admin";

export function canAccess(role: string | null | undefined, level: AccessLevel): boolean {
  if (role === "ADMIN") return true;
  return level === "staff" && role === "EDITOR";
}
