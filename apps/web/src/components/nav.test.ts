import { describe, expect, it } from "vitest";
import { activeIndex, isFocusPage, NAV } from "./nav";

const at = (path: string) => NAV[activeIndex(path, "ru")]?.key;

describe("navigation", () => {
  it("lights up the place a page belongs to", () => {
    expect(at("/ru")).toBe("home");
    expect(at("/ru/kitoblar/rus-tili-a1")).toBe("kitoblar");
    expect(at("/ru/takrorlash")).toBe("sozlar");
    expect(at("/ru/grammatika/fellar")).toBe("sozlar");
    expect(at("/profil")).toBe("men");
    expect(at("/ru/daraja")).toBeUndefined();
  });
  it("hides the menu only in a lesson and a review", () => {
    expect(isFocusPage("/ru/oqish")).toBe(true);
    expect(isFocusPage("/en/takrorlash")).toBe(true);
    expect(isFocusPage("/ru/mashq")).toBe(true);
    expect(isFocusPage("/ru/grammatika")).toBe(false);
    expect(isFocusPage("/ru/kitoblar")).toBe(false);
  });
});
