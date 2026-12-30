import { describe, expect, it } from "vitest";
import { parseDialog, spoken, wordAt } from "./dialog";
import { tapPair, tokenKeys } from "./answers";

describe("dialog text", () => {
  it("reads a conversation", () => {
    expect(parseDialog("Ази\u0301з: Приве\u0301т, Ди\u0301ма!\nАнна Ивановна: Здравствуйте!")).toEqual([
      { who: "Ази\u0301з", text: "Приве\u0301т, Ди\u0301ма!" }, { who: "Анна Ивановна", text: "Здравствуйте!" },
    ]);
  });
  it("leaves ordinary text alone", () => {
    expect(parseDialog("This is Tom.\nHe has two things: a cat and a dog.")).toBeNull();
    expect(parseDialog("Tom: Hello!")).toBeNull();
  });
  it("finds the word being said, stress marks aside", () => {
    const text = "Приве\u0301т, Ди\u0301ма! Как дела\u0301?";
    expect(spoken(text)).toBe("Привет, Дима! Как дела?");
    expect([0, 8, 14, 18].map((i) => wordAt(text, i))).toEqual([0, 1, 2, 3]);
  });
});

describe("tiles", () => {
  it("numbers equal words", () => expect(tokenKeys(["и", "я", "и"])).toEqual(["и#0", "я#0", "и#1"]));
  it("moves a taken tile to the new partner", () => {
    expect(tapPair([[0, 1]], 1, 1, { left: 2, right: 2 })).toEqual([[1, 1]]);
    expect(tapPair([[0, 1]], 1, 1, { left: 3, right: 2 })).toEqual([[0, 1], [1, 1]]);
  });
});
