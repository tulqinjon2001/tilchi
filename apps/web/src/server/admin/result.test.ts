import { describe, expect, it } from "vitest";
import { fail, guarded, ok, withNulls } from "./result";

const prismaError = (code: string) => Object.assign(new Error("boom"), { name: "PrismaClientKnownRequestError", code });

describe("guarded", () => {
  // Regression: under Next's bundler `instanceof PrismaClientKnownRequestError` was false for real
  // Prisma errors, so duplicates crashed the page instead of showing a message.
  it("recognises Prisma errors by name and code, not by class identity", async () => {
    expect(await guarded(async () => { throw prismaError("P2002"); }, { unique: "dup" })).toEqual(fail("dup"));
    expect(await guarded(async () => { throw prismaError("P2003"); }, { fk: "fk" })).toEqual(fail("fk"));
    expect(await guarded(async () => { throw prismaError("P2025"); })).toEqual(fail("Yozuv topilmadi"));
  });
  it("rethrows everything else, and passes results through", async () => {
    await expect(guarded(async () => { throw new Error("db down"); })).rejects.toThrow("db down");
    await expect(guarded(async () => { throw prismaError("P9999"); })).rejects.toThrow("boom");
    expect(await guarded(async () => ok(5))).toEqual(ok(5));
  });
});

describe("withNulls", () => {
  it("turns missing optional fields into null so updates clear them", () => {
    expect(withNulls({ a: 1, b: undefined } as Record<string, unknown>, ["b", "c"])).toEqual({ a: 1, b: null, c: null });
    expect(withNulls({ b: "keep" }, ["b"])).toEqual({ b: "keep" });
  });
});
