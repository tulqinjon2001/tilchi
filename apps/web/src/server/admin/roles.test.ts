import { describe, expect, it } from "vitest";
import { canAccess } from "./roles";

describe("canAccess", () => {
  it("admin can do everything", () => {
    expect(canAccess("ADMIN", "staff")).toBe(true);
    expect(canAccess("ADMIN", "admin")).toBe(true);
  });
  it("editor is staff but not admin", () => {
    expect(canAccess("EDITOR", "staff")).toBe(true);
    expect(canAccess("EDITOR", "admin")).toBe(false);
  });
  it("learners and unknown roles get nothing", () => {
    for (const r of ["USER", "", undefined, null, "admin", "SUPERUSER"]) {
      expect(canAccess(r as string, "staff")).toBe(false);
      expect(canAccess(r as string, "admin")).toBe(false);
    }
  });
});
