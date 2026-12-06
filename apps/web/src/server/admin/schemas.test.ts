import { describe, expect, it } from "vitest";
import { bookInput, editionInput, holderInput, languageInput, licenseInput } from "./schemas";
import { parseInput } from "./result";

const book = { languageCode: "en", slug: "english-starter", title: "T", description: "d", levelFrom: "A0", levelTo: "A1" };

describe("form input", () => {
  it("empty strings from HTML forms count as 'not provided'", () => {
    const r = parseInput(editionInput, { name: "2-nashr", year: "", isbn: "" });
    expect(r).toEqual({ ok: true, data: { name: "2-nashr", year: undefined, isbn: undefined } });
  });

  it("slug: lowercase words joined by single dashes", () => {
    for (const bad of ["Has Space", "UPPER", "a--b", "-a", "a-", "o‘zbek", ""]) {
      expect(parseInput(bookInput, { ...book, slug: bad }).ok).toBe(false);
    }
    expect(parseInput(bookInput, { ...book, slug: "a-1-b" }).ok).toBe(true);
  });

  it("level range must be ordered", () => {
    const r = parseInput(bookInput, { ...book, levelFrom: "B1", levelTo: "A2" });
    expect(r).toMatchObject({ ok: false });
    expect((r as { error: string }).error).toContain("levelTo");
  });

  it("language code is 2-3 lowercase letters", () => {
    expect(parseInput(languageInput, { code: "en", name: "Ingliz" }).ok).toBe(true);
    expect(parseInput(languageInput, { code: "EN", name: "x" }).ok).toBe(false);
    expect(parseInput(languageInput, { code: "english", name: "x" }).ok).toBe(false);
  });

  it("checkbox: absent = inactive", () => {
    expect(parseInput(languageInput, { code: "ru", name: "Rus" })).toMatchObject({ ok: true, data: { isActive: false } });
  });

  it("holder: website must be a URL, country a 2-letter code (upper-cased)", () => {
    const base = { name: "N", type: "PUBLISHER" };
    expect(parseInput(holderInput, { ...base, websiteUrl: "not a url" }).ok).toBe(false);
    expect(parseInput(holderInput, { ...base, websiteUrl: "https://x.uz", country: "uz" })).toMatchObject({ ok: true, data: { country: "UZ" } });
    expect(parseInput(holderInput, { ...base, type: "WIZARD" }).ok).toBe(false);
  });

  it("license: expiry must be after the grant date; ISBN shape", () => {
    const l = { holderId: "h", scope: "matn", grantedAt: "2026-05-01" };
    expect(parseInput(licenseInput, { ...l, expiresAt: "2026-04-01" }).ok).toBe(false);
    expect(parseInput(licenseInput, { ...l, expiresAt: "2027-05-01" }).ok).toBe(true);
    expect(parseInput(licenseInput, { ...l, expiresAt: "" }).ok).toBe(true);
    expect(parseInput(licenseInput, { ...l, grantedAt: "yesterday-ish" }).ok).toBe(false);
    expect(parseInput(editionInput, { name: "x", isbn: "978-3-16-148410-0" }).ok).toBe(true);
    expect(parseInput(editionInput, { name: "x", isbn: "abc" }).ok).toBe(false);
  });
});
