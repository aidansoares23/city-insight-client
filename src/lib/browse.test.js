import { describe, it, expect } from "vitest";
import { factParts, matchCities, matchedAlias, normalizeQuery, filterAndSort, groupByRegion, pickFeatured, previewCities, regionBlurb, regionFacts, regionOf, regionsPresent, SORTS } from "./browse";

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

  const withAliases = [
    { slug: "san-luis-obispo-ca", name: "San Luis Obispo", aliases: ["slo", "sanluisobispo"] },
    { slug: "santa-monica-ca", name: "Santa Monica", aliases: ["sm", "santamonica"] },
    { slug: "san-mateo-ca", name: "San Mateo", aliases: ["sm", "sanmateo"] },
    { slug: "sloat-ca", name: "Sloat" },
    { slug: "chico-ca", name: "Chico" },
  ];

  it("finds a city by an alias, however it's typed, before name prefixes", () => {
    for (const q of ["SLO", "s.l.o.", "slo, CA"]) {
      expect(matchCities(withAliases, q)[0].slug).toBe("san-luis-obispo-ca");
    }
    expect(matchCities(withAliases, "slo").map((c) => c.slug)).toEqual(["san-luis-obispo-ca", "sloat-ca"]);
  });

  it("returns every city an alias could mean", () => {
    expect(matchCities(withAliases, "sm").map((c) => c.slug)).toEqual(["san-mateo-ca", "santa-monica-ca"]);
  });

  it("reports which alias matched, for the suggestion hint", () => {
    expect(matchedAlias(withAliases[0], "S.L.O.")).toBe("slo");
    expect(matchedAlias(withAliases[0], "san")).toBeNull();
    expect(matchedAlias(withAliases[4], "slo")).toBeNull();
  });

  it("normalizes like the server", () => {
    expect(normalizeQuery("  L.A., California ")).toBe("la");
    expect(normalizeQuery("santa-monica")).toBe("santa monica");
  });
});

describe("filterAndSort", () => {
  it("breaks ties A to Z", () => {
    expect(filterAndSort(cities, "", "region").map((c) => c.name)).toEqual(["Chico", "Jurupa Valley", "San Diego", "San Jose"]);
  });

  it("an alias filters Explore too", () => {
    const list = [...cities, { slug: "san-luis-obispo-ca", name: "San Luis Obispo", aliases: ["slo"] }];
    expect(filterAndSort(list, "SLO", "region").map((c) => c.slug)).toEqual(["san-luis-obispo-ca"]);
  });

  it("sorts lowest rent first with missing values last", () => {
    expect(filterAndSort(cities, "", "rent").map((c) => c.slug).at(-1)).toBe("san-diego-ca");
    expect(filterAndSort(cities, "", "rent")[0].slug).toBe("chico-ca");
  });

  it("filters by name before sorting", () => {
    expect(filterAndSort(cities, "san", "safety").map((c) => c.slug)).toEqual(["san-diego-ca", "san-jose-ca"]);
  });

  it("sorts biggest first", () => {
    expect(filterAndSort(cities, "", "population_desc")[0].slug).toBe("san-diego-ca");
  });

  it("falls back to By region for a sort we no longer offer", () => {
    const list = [
      { name: "Oakland", countyName: "Alameda County", medianRent: 2500 },
      { name: "Chico", countyName: "Butte County", medianRent: 1400 },
    ];
    expect(filterAndSort(list, "", "rent_desc").map((c) => c.name)).toEqual(["Chico", "Oakland"]);
  });

  it("offers a few sorts, By region first", () => {
    expect(SORTS.map((s) => s.value)).toEqual(["region", "rent", "safety", "population_desc", "fit"]);
  });
});

describe("regions", () => {
  const list = [
    { name: "San Diego", countyName: "San Diego County" },
    { name: "Oakland", countyName: "Alameda County" },
    { name: "Atlantis", countyName: "Nowhere County" },
    { name: "Berkeley", countyName: "Alameda County" },
    { name: "Redding", countyName: "Shasta County" },
  ];

  it("sorts north to south, A to Z within a region, unmapped counties last", () => {
    expect(filterAndSort(list, "", "region").map((c) => c.name)).toEqual([
      "Redding",
      "Berkeley",
      "Oakland",
      "San Diego",
      "Atlantis",
    ]);
  });

  it("groups a sorted list into region sections", () => {
    const groups = groupByRegion(filterAndSort(list, "", "region"));
    expect(groups.map((g) => [g.region, g.cities.length])).toEqual([
      ["North State", 1],
      ["Bay Area", 2],
      ["San Diego", 1],
      ["Elsewhere in California", 1],
    ]);
  });

  it("filters to one region, and search matches region names", () => {
    expect(filterAndSort(list, "", "name", "Bay Area").map((c) => c.name)).toEqual(["Berkeley", "Oakland"]);
    expect(filterAndSort(list, "bay area", "name").map((c) => c.name)).toEqual(["Berkeley", "Oakland"]);
  });

  it("lists only regions that have cities, in map order", () => {
    expect(regionsPresent(list)).toEqual(["North State", "Bay Area", "San Diego", "Elsewhere in California"]);
    expect(regionOf({})).toBe("Elsewhere in California");
  });

  it("previews a region with its biggest cities", () => {
    const towns = [
      { name: "Small", population: 10 },
      { name: "Big", population: 900 },
      { name: "Unknown", population: null },
      { name: "Mid", population: 300 },
    ];
    expect(previewCities(towns, 2).map((c) => c.name)).toEqual(["Big", "Mid"]);
  });

  it("sums a region up in one facts line", () => {
    expect(regionFacts([{ medianRent: 1900 }, { medianRent: 3412 }, { medianRent: null }])).toBe(
      "3 cities · median rent $1,900 to $3,412",
    );
    expect(regionFacts([{ medianRent: 1500 }])).toBe("1 city · median rent $1,500");
    expect(regionFacts([{}])).toBe("1 city");
  });

  it("has a description for every region we browse", () => {
    expect(regionBlurb("Bay Area")).toMatch(/San Francisco Bay/);
    expect(regionBlurb("Elsewhere in California")).toBeNull();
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

// How the city list joins the parts: "lead · rest".
const factLine = (city, sort = "name") => {
  const { lead, rest } = factParts(city, sort);
  return [lead, rest].filter(Boolean).join(" · ");
};

describe("factParts, joined", () => {
  const city = { medianRent: 1324, population: 93000, safetyScore: 6.04, livabilityScore: 62.6, reviewCount: 1 };
  it("shows rent and population by default", () => {
    expect(factLine(city)).toBe("$1,324/mo · 93K people");
  });
  it("leads with the sorted value", () => {
    expect(factLine(city, "safety")).toBe("Safety 6.0/10 · $1,324/mo");
    expect(factLine(city, "population_desc")).toBe("93K people · $1,324/mo");
  });
  it("says N/A instead of hiding a missing sorted value", () => {
    expect(factLine({ medianRent: 1000 }, "safety")).toBe("Safety N/A · $1,000/mo");
    expect(factLine({}, "fit")).toBe("Your fit N/A");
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
    expect(factParts(cities[2], "fit").lead).toBe("Your fit 80/100");
  });
});
