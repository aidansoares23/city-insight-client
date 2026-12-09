import { describe, expect, it } from "vitest";
import {
  QUESTIONS,
  askedFor,
  availableQuestions,
  catchFor,
  catches,
  examplesFor,
  livabilityWeightsFrom,
  matchWeights,
  rankCities,
  reasons,
  rentPremium,
  stretchPick,
  topMatches,
} from "./cityMatch";

const city = (name, o = {}) => ({
  name,
  slug: name.toLowerCase().replace(/ /g, "-"),
  population: 150_000,
  medianRent: 2000,
  safetyScore: 6,
  aqiValue: 30,
  walkIndex: 12,
  oceanMiles: 50,
  summerHighF: 88,
  comfortableDays: 200,
  hotDays: 10,
  countyName: null,
  ...o,
});

const coast = city("Coastal", { oceanMiles: 2, summerHighF: 74, comfortableDays: 300, medianRent: 2600, walkIndex: 15.5 });
const valley = city("Valley", { oceanMiles: 100, summerHighF: 100, comfortableDays: 120, hotDays: 60, medianRent: 1400, walkIndex: 9 });
const metro = city("Metro", { population: 1_500_000, walkIndex: 16, oceanMiles: 12, summerHighF: 84, medianRent: 2300, safetyScore: 4 });
const suburb = city("Suburb", { population: 60_000, walkIndex: 8, safetyScore: 8.5, medianRent: 2100 });
const ALL = [coast, valley, metro, suburb];
const NONE = { budget: "any", ocean: "any", weather: "any", feel: "any" };

describe("matching wants", () => {
  it("a beach-and-mild person gets the coastal city; a cheap-and-hot person gets the valley", () => {
    expect(topMatches(ALL, { ...NONE, ocean: "beach", weather: "mild" })[0].name).toBe("Coastal");
    expect(topMatches(ALL, { ...NONE, budget: "1800", weather: "warm" })[0].name).toBe("Valley");
  });

  it("big city and quiet streets pull in opposite directions", () => {
    expect(topMatches(ALL, { ...NONE, feel: "bigcity" })[0].name).toBe("Metro");
    expect(topMatches(ALL, { ...NONE, feel: "quiet" })[0].name).toBe("Suburb");
  });

  it("no preference leaves a want out of the weights entirely", () => {
    expect(Object.keys(matchWeights(NONE)).sort()).toEqual(["air", "cheap", "safety"]);
    const w = matchWeights({ ...NONE, budget: "2400", ocean: "beach", safetyVsRent: "a" });
    expect(w.budget).toBeGreaterThan(w.safety);
    expect(w.ocean).toBeGreaterThan(0);
    expect(w.safety).toBeGreaterThan(matchWeights(NONE).safety);
  });

  it("one extreme city doesn't squeeze the rest together (percentiles, not min-max)", () => {
    const cities = [
      city("A", { safetyScore: 0 }), // one outlier at the bottom
      city("B", { safetyScore: 6 }),
      city("C", { safetyScore: 7 }),
      city("D", { safetyScore: 8 }),
    ];
    const [d, c, b] = rankCities(cities, { ...NONE, safetyVsRent: "a" });
    expect(d.parts.safety - c.parts.safety).toBeCloseTo(c.parts.safety - b.parts.safety);
  });

  it("an AQI of 0 is a missing reading, not the cleanest air", () => {
    const cities = [city("Zero", { aqiValue: 0 }), city("Clean", { aqiValue: 10 }), city("Smoggy", { aqiValue: 60 })];
    const zero = rankCities(cities, NONE).find((c) => c.name === "Zero");
    expect(zero.parts.air).toBeNull();
  });

  it("keeps at most two cities from one region", () => {
    const la = Array.from({ length: 5 }, (_, i) => city(`LA ${i}`, { countyName: "Los Angeles County", safetyScore: 9 - i * 0.1 }));
    const other = city("Elsewhere", { countyName: "Fresno County", safetyScore: 1 });
    const names = topMatches([...la, other], NONE, 4).map((c) => c.name);
    expect(names.filter((n) => n.startsWith("LA"))).toHaveLength(2);
    expect(names).toContain("Elsewhere");
  });
});

describe("words", () => {
  it("says why a city fits and names the catch", () => {
    const answers = { ...NONE, budget: "2400", ocean: "beach", weather: "mild" };
    const [best] = rankCities(ALL, answers).filter((c) => c.name === "Coastal");
    expect(reasons(best, answers).join(" ")).toMatch(/beach|coast/i);
    expect(catchFor(best, answers)).toBe("Typical rent is about $200 over your budget");
  });

  it("doesn't call a city walkable or cool unless the data says so", () => {
    const answers = { ...NONE, feel: "walkable", weather: "cool" };
    const ranked = rankCities(ALL, answers);
    const text = (name) => reasons(ranked.find((c) => c.name === name), answers, 5).join(" | ");
    expect(text("Coastal")).toContain("Very walkable");
    expect(text("Coastal")).toContain("Cool summers");
    expect(catchFor(ranked.find((c) => c.name === "Valley"), answers)).toMatch(/car-dependent|Hot summers/);
  });

  it("lists what the person asked for, skipping no-preference answers", () => {
    expect(askedFor({ budget: "2400", ocean: "any", weather: "mild", feel: "walkable" })).toEqual([
      "$1,800 to $2,400",
      "mild all year",
      "walk to coffee and shops",
    ]);
  });

  it("finds example cities for weather and feel options", () => {
    expect(examplesFor(ALL, "weather", "mild")[0]).toBe("Coastal");
    expect(examplesFor(ALL, "feel", "bigcity")[0]).toBe("Metro");
    expect(examplesFor(ALL, "budget", "1800")).toEqual([]);
  });
});

describe("catches", () => {
  it("names every real miss when answers can't all be met, biggest first", () => {
    const answers = { ...NONE, budget: "1800", feel: "bigcity", ocean: "beach" };
    const coastal = rankCities(ALL, answers).find((c) => c.name === "Coastal");
    const list = catches(coastal, answers);
    expect(list).toHaveLength(2);
    expect(list.join(" ")).toMatch(/over your budget/);
    expect(list.join(" ")).toMatch(/Smaller and quieter/);
  });
});

describe("stretchPick", () => {
  it("offers the better city just over budget", () => {
    const answers = { ...NONE, budget: "2400", ocean: "beach", weather: "mild" };
    const shown = topMatches(ALL, answers).filter((c) => c.name !== "Coastal");
    expect(stretchPick(ALL, answers, shown)).toMatchObject({ city: { name: "Coastal" }, over: 200 });
  });

  it("is null without a budget", () => {
    expect(stretchPick(ALL, NONE, topMatches(ALL, NONE))).toBeNull();
  });
});

describe("availableQuestions", () => {
  it("skips a question when most cities lack its data", () => {
    const old = ALL.map(({ oceanMiles: _o, ...c }) => c);
    expect(availableQuestions(old).map((q) => q.key)).not.toContain("ocean");
    expect(availableQuestions(ALL)).toHaveLength(QUESTIONS.length);
  });
});

describe("livabilityWeightsFrom", () => {
  it("turns the trade-offs and budget into site-wide priorities (1-10)", () => {
    const w = livabilityWeightsFrom({ budget: "1800", safetyVsRent: "a", airVsRent: "a" });
    expect(w.safety).toBeGreaterThan(5);
    expect(w.affordability).toBeGreaterThan(4);
    for (const v of Object.values(livabilityWeightsFrom({ budget: "any", safetyVsRent: "b", airVsRent: "b" }))) {
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(10);
    }
  });
  it("the weather answer moves the climate priority", () => {
    expect(livabilityWeightsFrom({}).climate).toBe(3);
    expect(livabilityWeightsFrom({ weather: "mild" }).climate).toBe(6);
    expect(livabilityWeightsFrom({ weather: "warm" }).climate).toBe(1);
  });
});

describe("rentPremium", () => {
  it("finds what the safest third costs, and stays quiet with too few cities", () => {
    const cities = Array.from({ length: 12 }, (_, i) => city(`C${i}`, { safetyScore: i, medianRent: 1500 + i * 100 }));
    expect(rentPremium(cities, "safety")).toBeGreaterThanOrEqual(100);
    expect(rentPremium(cities.slice(0, 5), "safety")).toBeNull();
  });
});
