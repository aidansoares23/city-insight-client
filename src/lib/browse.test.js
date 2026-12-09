import { describe, it, expect } from "vitest";
import { factLine, factParts, matchCities, filterAndSort, pickFeatured, SORTS } from "./browse";

const cities = [
  { slug: "san-jose-ca", name: "San Jose", state: "CA", medianRent: 3000, safetyScore: 6, population: 970000 },
  { slug: "jurupa-valley-ca", name: "Jurupa Valley", state: "CA", medianRent: 2100, safetyScore: null, population: 105000 },
  { slug: "chico-ca", name: "Chico", state: "CA", medianRent: 1442, safetyScore: 7.6, population: 102000 },
  { slug: "san-diego-ca", name: "San Diego", state: "CA", medianRent: null, safetyScore: 6.5, population: 1380000 },
];

describe("matchCities", () => {
  it("puts prefix matches before substring matches", () => {
    expect(matchCities(cities, "j").map((c) => c.slug)).toEqual(["jurupa-valley-ca", "san-jose-ca"]);
  });

  it("returns nothing for a blank query", () => {
    expect(matchCities(cities, "  ")).toEqual([]);
  });
});

describe("filterAndSort", () => {
  it("defaults to A to Z", () => {
    expect(filterAndSort(cities, "", "name").map((c) => c.name)).toEqual(["Chico", "Jurupa Valley", "San Diego", "San Jose"]);
  });

  it("sorts lowest rent first with missing values last", () => {
    expect(filterAndSort(cities, "", "rent").map((c) => c.slug).at(-1)).toBe("san-diego-ca");
    expect(filterAndSort(cities, "", "rent")[0].slug).toBe("chico-ca");
  });

  it("filters by name before sorting", () => {
    expect(filterAndSort(cities, "san", "safety").map((c) => c.slug)).toEqual(["san-diego-ca", "san-jose-ca"]);
  });

  it("offers both directions: highest rent first, Z to A", () => {
    const list = [
      { name: "Alpha", medianRent: 1500 },
      { name: "Bravo", medianRent: 2500 },
      { name: "Charlie", medianRent: null },
    ];
    expect(filterAndSort(list, "", "rent_desc").map((c) => c.name)).toEqual(["Bravo", "Alpha", "Charlie"]);
    expect(filterAndSort(list, "", "name_desc").map((c) => c.name)).toEqual(["Charlie", "Bravo", "Alpha"]);
  });

  it("reverse sorts lead with the same fact", () => {
    expect(factLine({ safetyScore: 4.2, medianRent: 1300 }, "safety_asc")).toMatch(/^Safety 4\.2\/10/);
  });

  it("falls back to A to Z for an unknown sort", () => {
    expect(filterAndSort(cities, "", "nope")[0].name).toBe("Chico");
  });

  it("offers A to Z first", () => {
    expect(SORTS[0].value).toBe("name");
  });
});

describe("pickFeatured", () => {
  const slugs = Array.from({ length: 25 }, (_, i) => `city-${i}`);

  it("is stable within a day and changes across days", () => {
    const morning = pickFeatured(slugs, 8, new Date("2026-12-07T08:00:00Z"));
    const evening = pickFeatured(slugs, 8, new Date("2026-12-07T20:00:00Z"));
    const tomorrow = pickFeatured(slugs, 8, new Date("2026-12-08T08:00:00Z"));
    expect(morning).toEqual(evening);
    expect(morning).not.toEqual(tomorrow);
  });

  it("returns distinct slugs and never more than asked", () => {
    const picks = pickFeatured(slugs, 8);
    expect(new Set(picks).size).toBe(8);
    expect(pickFeatured(slugs.slice(0, 3), 8)).toHaveLength(3);
  });
});

describe("factLine", () => {
  const city = { medianRent: 1324, population: 93000, safetyScore: 6.04, livabilityScore: 62.6, reviewCount: 1 };
  it("shows rent and population by default", () => {
    expect(factLine(city)).toBe("$1,324/mo · 93K people");
  });
  it("leads with the sorted value", () => {
    expect(factLine(city, "safety")).toBe("Safety 6.0/10 · $1,324/mo");
    expect(factLine(city, "livability")).toBe("Livability 63/100 · $1,324/mo");
    expect(factLine(city, "reviews")).toBe("1 review · $1,324/mo");
    expect(factLine(city, "population_desc")).toBe("93K people · $1,324/mo");
  });
  it("says N/A instead of hiding a missing sorted value", () => {
    expect(factLine({ medianRent: 1000 }, "safety")).toBe("Safety N/A · $1,000/mo");
    expect(factLine({}, "reviews")).toBe("No reviews yet");
  });
});

describe("Your fit sort", () => {
  it("orders by fitScore, missing last, and leads the fact line with it", () => {
    const cities = [
      { name: "A", fitScore: 60, livabilityScore: 90 },
      { name: "B", fitScore: null, livabilityScore: 95 },
      { name: "C", fitScore: 80, livabilityScore: 50 },
    ];
    expect(filterAndSort(cities, "", "fit").map((c) => c.name)).toEqual(["C", "A", "B"]);
    expect(filterAndSort(cities, "", "livability").map((c) => c.name)).toEqual(["B", "A", "C"]);
    expect(factParts(cities[2], "fit").lead).toBe("Your fit 80/100");
  });
});
