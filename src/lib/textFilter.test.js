// Mirrors city-insight-server/test/lib.textFilter.test.js: the browser copy must
// warn on what the server refuses and stay quiet on what it allows.
import { describe, expect, it } from "vitest";
import { hasBlockedWords, hasBlockedWordsInName } from "./textFilter";

describe("hasBlockedWords", () => {
  it("flags slurs, sexual terms and insults, including look-alike spellings", () => {
    for (const text of ["n1gger", "faggot", "kike", "spic", "gooks", "what a b1tch", "wh0re", "porn"]) {
      expect(hasBlockedWords(text), text).toBe(true);
    }
  });

  it("allows everyday swearing, real places and ordinary words", () => {
    const fine = [
      "the traffic is fucking awful", "shit parking downtown",
      "Middlesex", "Scunthorpe", "Cumberland", "Dickinson, ND", "Fort Dick, CA", "Hooker Oak park in Chico",
      "Rio Negro", "Cumming, GA", "Coxsackie", "analysis", "therapist", "raccoons", "spice market", "flame retardant",
    ];
    for (const text of fine) expect(hasBlockedWords(text), text).toBe(false);
  });
});

describe("hasBlockedWordsInName", () => {
  it("also blocks swearing, but not ordinary names", () => {
    expect(hasBlockedWordsInName("FuckThisTown")).toBe(true);
    for (const name of ["Dick Johnson", "Pat Hooker", "Cummings", "Glasscock"]) {
      expect(hasBlockedWordsInName(name), name).toBe(false);
    }
  });
});
