import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/city-places.json", () => ({
  default: {
    cities: {
      coastal: { eat: 60, night: 20, culture: 30, play: 40, parks: 50, peaks: 5, wild: 20, campus: null },
      valley: { eat: 5, night: 1, culture: 4, play: 30, parks: 30, peaks: 0, wild: 2, campus: null },
      metro: { eat: 250, night: 80, culture: 120, play: 80, parks: 90, peaks: 40, wild: 200, campus: { name: "Big U", km: 6 } },
      suburb: { eat: 3, night: 0, culture: 2, play: 90, parks: 120, peaks: 10, wild: 30, campus: null },
      college: { eat: 90, night: 12, culture: 15, play: 50, parks: 60, peaks: 1, wild: 5, campus: { name: "University of California, Davis", km: 2 } },
    },
  },
}));

const {
  QUESTIONS,
  askedFor,
  availableQuestions,
  catches,
  examplesFor,
  featuredMatches,
  livabilityWeightsFrom,
  matchWeights,
  rankCities,
  reasons,
  stretchPick,
  topMatches,
  tradeOff,
} = await import("./cityMatch");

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
  livabilityScore: 60,
  countyName: null,
  ...o,
});

const coast = city("Coastal", { oceanMiles: 2, summerHighF: 74, comfortableDays: 300, medianRent: 2600, walkIndex: 15.5 });
const valley = city("Valley", { oceanMiles: 100, summerHighF: 104, comfortableDays: 120, hotDays: 60, medianRent: 1400, walkIndex: 9 });
const metro = city("Metro", { population: 1_500_000, walkIndex: 16, oceanMiles: 12, summerHighF: 84, medianRent: 2300, safetyScore: 4 });
const suburb = city("Suburb", { population: 60_000, walkIndex: 8, safetyScore: 8.5, medianRent: 2100, summerHighF: 90 });
const college = city("College", { population: 66_000, walkIndex: 13, medianRent: 1900, summerHighF: 93, oceanMiles: 66 });
const ALL = [coast, valley, metro, suburb, college];
const NONE = { stage: "any", budget: "any", weekend: [], weather: "any", pace: "any" };

describe("matching wants", () => {
  it("beach and mild weather find the coast", () => {
    expect(topMatches(ALL, { ...NONE, weekend: ["beach"], weather: "mild" })[0].name).toBe("Coastal");
  });

  it("warm means the upper 80s, not the hottest city", () => {
    const ranked = rankCities(ALL, { ...NONE, weather: "warm" });
    expect(ranked.find((c) => c.name === "Valley").parts.weather).toBeLessThan(ranked.find((c) => c.name === "Suburb").parts.weather);
  });

  it("big city and quiet streets pull in opposite directions", () => {
    expect(topMatches(ALL, { ...NONE, pace: "bigcity" })[0].name).toBe("Metro");
    expect(topMatches(ALL, { ...NONE, pace: "quiet" })[0].name).toBe("Suburb");
  });

  it("a student is pointed at a campus town", () => {
    expect(topMatches(ALL, { ...NONE, stage: "student", budget: "2400" })[0].name).toBe("College");
  });

  it("food and culture weekends find the busy downtown", () => {
    expect(topMatches(ALL, { ...NONE, weekend: ["food", "culture"] })[0].name).toBe("Metro");
  });

  it("a family weighs playgrounds and safety", () => {
    const w = matchWeights({ ...NONE, stage: "family" });
    expect(w.family).toBeGreaterThan(0);
    expect(w.safety).toBeGreaterThan(matchWeights(NONE).safety);
    expect(topMatches(ALL, { ...NONE, stage: "family" })[0].name).toBe("Suburb");
  });

  it("no preference falls back to all-around livability, and leaves rent out", () => {
    const w = matchWeights(NONE);
    expect(w.livability).toBeGreaterThan(0);
    expect(w.cheap).toBe(0);
    expect(matchWeights({ ...NONE, weekend: ["beach"] }).livability).toBeUndefined();
  });

  it("one extreme city doesn't squeeze the rest together (percentiles, not min-max)", () => {
    const cities = [
      city("A", { safetyScore: 5 }),
      city("B", { safetyScore: 6 }),
      city("C", { safetyScore: 7 }),
      city("Outlier", { safetyScore: 0.1 }),
    ];
    const parts = Object.fromEntries(rankCities(cities, NONE).map((c) => [c.name, c.parts.safety]));
    expect(parts.B - parts.A).toBeCloseTo(parts.C - parts.B);
  });

  it("an AQI of 0 is a missing reading, not the cleanest air", () => {
    const ranked = rankCities([city("Zero", { aqiValue: 0 }), city("Clean", { aqiValue: 20 })], NONE);
    expect(ranked.find((c) => c.name === "Zero").parts.air).toBeNull();
  });

  it("keeps at most two cities from one region when another city is nearly as good", () => {
    const la = (n) => city(`LA ${n}`, { countyName: "Los Angeles County", oceanMiles: 3 });
    const list = [la(1), la(2), la(3), city("Near", { oceanMiles: 9 })];
    expect(topMatches(list, { ...NONE, weekend: ["beach"] }).map((c) => c.name)).toEqual(["LA 1", "LA 2", "Near"]);
  });

  it("lets a region past its cap when the alternative is far worse", () => {
    const la = (n) => city(`LA ${n}`, { countyName: "Los Angeles County", oceanMiles: 3 });
    const list = [la(1), la(2), la(3), city("Far", { oceanMiles: 80 })];
    expect(topMatches(list, { ...NONE, weekend: ["beach"] }).map((c) => c.name)).toEqual(["LA 1", "LA 2", "LA 3", "Far"]);
  });
});

describe("dealbreakers", () => {
  const many = Array.from({ length: 8 }, (_, i) => city(`Town ${i}`, { safetyScore: 5 + i * 0.4 }));

  it("leaves out cities that fail one", () => {
    const hot = city("Oven", { summerHighF: 101, oceanMiles: 2 });
    const names = rankCities([...many, hot], { ...NONE, weekend: ["beach"], avoid: ["heat"] }).map((c) => c.name);
    expect(names).not.toContain("Oven");
  });

  it("drops the bottom quarter on safety for 'crime'", () => {
    const names = rankCities(many, { ...NONE, avoid: ["crime"] }).map((c) => c.name);
    expect(names).not.toContain("Town 0");
    expect(names).not.toContain("Town 1");
    expect(names).toContain("Town 2");
  });

  it("falls back to a penalty when nearly everything is ruled out", () => {
    const ranked = rankCities(ALL, { ...NONE, avoid: ["heat", "car"] });
    expect(ranked).toHaveLength(ALL.length);
    expect(ranked.at(-1).ruledOut.length).toBeGreaterThan(0);
  });

  it("asks the question with a skip option and shows in the summary", () => {
    const q = QUESTIONS.find((x) => x.key === "avoid");
    expect(q.multi).toBeGreaterThan(1);
    expect(q.skip).toBeTruthy();
    expect(askedFor({ ...NONE, avoid: ["heat", "smog"] })).toEqual(["Ruling out summers in the mid 90s and hazy air"]);
  });
});

describe("worth knowing", () => {
  it("says crime is a bit above average for a city that passed the crime dealbreaker", () => {
    const a = { ...NONE, avoid: ["crime"] };
    const shaky = { ...city("Shaky"), parts: { safety: 35 } };
    expect(tradeOff(shaky, a)).toBe("Crime a bit above average");
    expect(tradeOff(shaky, NONE)).toBe("More crime than most");
  });

  it("always has something to say about a pick that does well on everything asked", () => {
    const easy = city("Easy", { hotDays: 45, medianRent: 1500 });
    const [best] = rankCities([easy, coast], { ...NONE, budget: "2400" });
    expect(best.name).toBe("Easy");
    expect(tradeOff(best, { ...NONE, budget: "2400" })).toMatch(/90°F/);
  });
});

describe("featuredMatches", () => {
  it("offers a best fit, a cheaper near-equal, and a city from another region", () => {
    const sd = (n, rent) => city(`SD ${n}`, { countyName: "San Diego County", oceanMiles: 3, medianRent: rent, comfortableDays: 300 });
    const list = [sd(1, 2600), sd(2, 2300), city("North", { countyName: "Sonoma County", oceanMiles: 20, medianRent: 2200 })];
    const { picks } = featuredMatches(list, { ...NONE, weekend: ["beach"], weather: "mild" });
    expect(picks.map((p) => p.kind)).toEqual(["best", "value", "other"]);
    expect(picks.map((p) => p.city.name)).toEqual(["SD 1", "SD 2", "North"]);
  });

  it("never shows a pick twice", () => {
    const { picks, more } = featuredMatches(ALL, { ...NONE, weekend: ["beach"] });
    const slugs = [...picks.map((p) => p.city.slug), ...more.map((c) => c.slug)];
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});

describe("words", () => {
  it("says why a city fits", () => {
    const [top] = rankCities(ALL, { ...NONE, stage: "student", budget: "2400" });
    expect(reasons(top, { ...NONE, stage: "student", budget: "2400" })).toContain("Home to University of California, Davis");
  });

  it("every pick names a trade-off, even one that does everything asked", () => {
    const answers = { ...NONE, weekend: ["beach"], weather: "mild" };
    const ranked = rankCities(ALL, answers);
    for (const c of ranked) expect(tradeOff(c, answers)).toBeTruthy();
    expect(tradeOff(ranked.find((c) => c.name === "Valley"), answers)).toMatch(/miles from the coast|hotter/);
  });

  it("names every real miss when answers can't all be met, biggest first", () => {
    const answers = { ...NONE, budget: "1800", weekend: ["beach"], weather: "cool" };
    const coastal = rankCities(ALL, answers).find((c) => c.name === "Coastal");
    expect(catches(coastal, answers)[0]).toMatch(/over your budget/);
  });

  it("lists what the person asked for, skipping no-preference answers", () => {
    expect(askedFor({ ...NONE, stage: "student", budget: "1800", weekend: ["beach", "food"] })).toEqual([
      "In school",
      "under $1,800",
      "a day at the beach and good food, a night out",
    ]);
  });

  it("finds example cities for weekend, weather and pace options", () => {
    const big = ALL.map((c) => ({ ...c, population: 200_000 }));
    expect(examplesFor(big, "weekend", "beach")[0]).toBe("Coastal");
    expect(examplesFor(big, "pace", "walkable")[0]).toBe("Metro");
    expect(examplesFor(big, "budget", "1800")).toEqual([]);
  });
});

describe("stretchPick", () => {
  it("offers the better city just over budget", () => {
    const answers = { ...NONE, budget: "1800", weekend: ["beach"], weather: "mild" };
    const shown = topMatches(ALL, answers, 2).filter((c) => c.name !== "Coastal");
    expect(stretchPick(ALL, answers, shown)?.city.name).toBe("Coastal");
  });

  it("is null without a budget", () => {
    expect(stretchPick(ALL, NONE, ALL)).toBeNull();
  });
});

describe("availableQuestions", () => {
  it("skips a question when most cities lack its data", () => {
    const keys = availableQuestions(ALL.map((c) => ({ ...c, summerHighF: null }))).map((q) => q.key);
    expect(keys).not.toContain("weather");
    expect(keys).toContain("weekend");
    expect(availableQuestions([]).length).toBe(QUESTIONS.length);
  });
});

describe("livabilityWeightsFrom", () => {
  it("turns life stage and budget into site-wide priorities (1-10)", () => {
    const base = livabilityWeightsFrom(NONE);
    expect(livabilityWeightsFrom({ ...NONE, stage: "family" }).safety).toBeGreaterThan(base.safety);
    expect(livabilityWeightsFrom({ ...NONE, stage: "student", budget: "1800" }).affordability).toBeGreaterThan(base.affordability);
    for (const v of Object.values(livabilityWeightsFrom({ stage: "retiring", weather: "mild", budget: "1800" }))) {
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(10);
    }
  });

  it("the weather answer moves the climate priority", () => {
    expect(livabilityWeightsFrom({ weather: "mild" }).climate).toBeGreaterThan(livabilityWeightsFrom({ weather: "warm" }).climate);
  });
});
