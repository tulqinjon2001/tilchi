import { describe, expect, it } from "vitest";
import { spokenPart } from "./spoken-part";

describe("spokenPart", () => {
  it("leaves out the Uzbek correction wherever it stands", () => {
    expect(spokenPart("Это **отлично**!\n\nTuzatish: “У меня” deyiladi.\n\nУ тебя есть друг?")).toBe("Это отлично!\nУ тебя есть друг?");
    expect(spokenPart("Nice.\n**Tuzatish:** I have.")).toBe("Nice.");
  });
});
