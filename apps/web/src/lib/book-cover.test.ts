import { describe, expect, it } from "vitest";
import { coverLetter, coverOf } from "./book-cover";

describe("generated covers", () => {
  it("gives a title the same cover every time", () => {
    expect(coverOf("Русский старт")).toBe(coverOf("Русский старт"));
  });
  it("uses the title's own letter only in the script being learned", () => {
    expect(coverLetter("Русский старт", "ru")).toBe("Р");
    expect(coverLetter("Rus tili: A1", "ru")).toBe("Я");
    expect(coverLetter("English Starter", "en")).toBe("E");
    expect(coverLetter("1001", "en")).toBe("A");
  });
});
