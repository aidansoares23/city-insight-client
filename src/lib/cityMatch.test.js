import { describe, expect, it } from "vitest";
import { PAIRS, priorityOrder, rentPremium, strengths, topMatches, weightsFromChoices } from "./cityMatch";

describe("weightsFromChoices", () => {
  it("someone who always picks safety gets a clear safety-first profile", () => {
    const choices = PAIRS.map((p) => (p.a === "safety" ? "a" : p.b === "safety" ? "b" : "none"));
    const w = weightsFromChoices(choices);
    expect(w.safety).toBe(10);
    expect(Math.max(w.reviews, w.affordability, w.air)).toBeLessThan(5);
    expect(priorityOrder(w)[0]).toBe("Safety");
  });
  it("no preference anywhere gives equal weights, never zero", () => {
    expect(weightsFromChoices({})).toEqual({ reviews: 5.5, safety: 5.5, affordability: 5.5, air: 5.5 });
    const allA = weightsFromChoices(PAIRS.map(() => "a"));
    expect(Math.min(...Object.values(allA))).toBeGreaterThanOrEqual(1);
  });
});

const city = (name, o) => ({ name, slug: name, ...o });

describe("topMatches and strengths", () => {
  const cities = [
    city("Safe", { population: 100_000, livabilityParts: { reviews: null, safety: 95, affordability: 30, air: 50 } }),
    city("Cheap", { population: 100_000, livabilityParts: { reviews: null, safety: 30, affordability: 95, air: 50 } }),
    city("Big", { population: 1_000_000, livabilityParts: { reviews: null, safety: 60, affordability: 60, air: 60 } }),
    city("NoData", { population: 100_000, livabilityParts: null }),
  ];
  const safetyFirst = { reviews: 1, safety: 10, affordability: 1, air: 1 };
  it("ranks by fit within the chosen size", () => {
    expect(topMatches(cities, safetyFirst, "any").map((c) => c.name)).toEqual(["Safe", "Big", "Cheap"]);
    expect(topMatches(cities, safetyFirst, "large").map((c) => c.name)).toEqual(["Big"]);
  });
  it("names what a city does well", () => {
    expect(strengths(cities[0], safetyFirst)).toBe("Strong on safety");
    expect(strengths(cities[2], safetyFirst)).toBeNull();
  });
});

describe("rentPremium", () => {
  it("rent gap between the safest third and the rest, only when real", () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({ safetyScore: i, medianRent: 1000 + (i >= 8 ? 600 : 0) }));
    expect(rentPremium(rows, "safety")).toBe(600);
    const flat = rows.map((r) => ({ ...r, medianRent: 1500 }));
    expect(rentPremium(flat, "safety")).toBeNull();
  });
});
