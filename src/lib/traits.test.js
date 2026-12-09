import { describe, expect, it } from "vitest";
import { cityTraits, coastTrait, walkTrait, weatherTrait } from "./traits";

// From the NOAA fixture (2026-12-09).
const SAN_DIEGO = { summerHighF: 76.3, winterLowF: 50.1, comfortableDays: 332, hotDays: 3, rainyDays: 20 };
const VISALIA = { summerHighF: 93.5, winterLowF: 38.2, comfortableDays: 192, hotDays: 95, rainyDays: 26 };
const SAN_FRANCISCO = { summerHighF: 67.1, winterLowF: 46.8, comfortableDays: 249, hotDays: 3, rainyDays: 45 };
const SLO = { summerHighF: 79, winterLowF: 43.9, comfortableDays: 289, hotDays: 19, rainyDays: 33 };

describe("weatherTrait", () => {
  it("names the climate in words", () => {
    expect(weatherTrait(SAN_DIEGO).headline).toBe("Mild all year");
    expect(weatherTrait(VISALIA).headline).toBe("Hot summers");
    expect(weatherTrait(SAN_FRANCISCO).headline).toBe("Cool summers");
    expect(weatherTrait(SLO).headline).toBe("Warm summers");
  });
  it("leads the small print with heat where it's hot, comfort where it isn't", () => {
    expect(weatherTrait(VISALIA).note).toBe("95 days a year at 90°F or hotter");
    expect(weatherTrait(SAN_DIEGO).note).toBe("332 comfortable days a year, 20 rainy");
    expect(weatherTrait(SAN_DIEGO).detail).toBe("Summer highs around 76°F, winter lows around 50°F");
  });
  it("is null without climate data", () => {
    expect(weatherTrait({})).toBeNull();
    expect(weatherTrait(null)).toBeNull();
  });
});

describe("walkTrait", () => {
  it("uses the EPA bands", () => {
    expect(walkTrait({ walkIndex: 16.4 }).headline).toBe("Very walkable");
    expect(walkTrait({ walkIndex: 12.1 }).headline).toBe("Walkable in places");
    expect(walkTrait({ walkIndex: 8.7 }).headline).toBe("Mostly car-dependent");
    expect(walkTrait({ walkIndex: 4 }).headline).toBe("Car-dependent");
    expect(walkTrait({ walkIndex: 12.1 }).detail).toBe("EPA walkability index 12.1 of 20");
    expect(walkTrait({ walkIndex: null })).toBeNull();
  });
});

describe("coastTrait", () => {
  it("describes the distance to the ocean", () => {
    expect(coastTrait({ oceanMiles: 0.4 }).headline).toBe("On the coast");
    expect(coastTrait({ oceanMiles: 0.4 }).detail).toBe("About 1 mile to the ocean");
    expect(coastTrait({ oceanMiles: 9 }).headline).toBe("Near the coast");
    expect(coastTrait({ oceanMiles: 40 }).headline).toBe("An easy drive to the beach");
    expect(coastTrait({ oceanMiles: 120 }).headline).toBe("Inland");
    expect(coastTrait({})).toBeNull();
  });
});

describe("cityTraits", () => {
  it("lists only the traits with data", () => {
    expect(cityTraits({ ...SLO, walkIndex: 12.1, oceanMiles: 9 }).map((t) => t.label)).toEqual([
      "Weather", "Getting around", "The coast",
    ]);
    expect(cityTraits({ walkIndex: 12.1 }).map((t) => t.label)).toEqual(["Getting around"]);
    expect(cityTraits(null)).toEqual([]);
  });
});
