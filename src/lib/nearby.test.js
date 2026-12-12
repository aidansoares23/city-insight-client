import { describe, it, expect } from "vitest";
import { milesBetween, formatMiles, nearest, gettingAway, PLACES } from "./nearby";

const SLO = { lat: 35.2828, lng: -120.6596 };
const ANAHEIM = { lat: 33.8366, lng: -117.9143 };

describe("milesBetween", () => {
  it("matches known distances within a mile or two", () => {
    // LAX to SFO is about 337 straight-line miles.
    expect(milesBetween(33.9416, -118.4085, 37.6213, -122.379)).toBeGreaterThan(334);
    expect(milesBetween(33.9416, -118.4085, 37.6213, -122.379)).toBeLessThan(340);
    expect(milesBetween(SLO.lat, SLO.lng, SLO.lat, SLO.lng)).toBe(0);
  });
});

describe("formatMiles", () => {
  it("rounds more the farther it is", () => {
    expect(formatMiles(3)).toBe("under 5 mi");
    expect(formatMiles(12.4)).toBe("12 mi");
    expect(formatMiles(47)).toBe("45 mi");
    expect(formatMiles(123)).toBe("120 mi");
    expect(formatMiles(NaN)).toBe("");
  });
});

describe("nearest", () => {
  it("sorts by distance and returns nothing without coordinates", () => {
    const parks = nearest("nationalParks", SLO.lat, SLO.lng, 3);
    expect(parks).toHaveLength(3);
    expect(parks[0].name).toBe("Pinnacles");
    expect(parks[0].miles).toBeLessThan(parks[1].miles);
    expect(nearest("nationalParks", null, SLO.lng)).toEqual([]);
  });
});

describe("gettingAway", () => {
  it("adds the nearest major hub when the nearest airport is small", () => {
    const { airports } = gettingAway(SLO.lat, SLO.lng);
    expect(airports[0].short).toBe("SBP");
    expect(airports[1].hub).toBe(true);
  });

  it("shows one airport when the nearest is a hub, and Disneyland next to Anaheim", () => {
    const g = gettingAway(ANAHEIM.lat, ANAHEIM.lng);
    expect(g.airports).toHaveLength(1);
    expect(g.airports[0].hub).toBe(true);
    expect(g.themeParks[0].name).toBe("Disneyland");
  });

  it("is null without coordinates", () => {
    expect(gettingAway(undefined, undefined)).toBeNull();
  });

  it("every place has valid California-ish coordinates", () => {
    for (const p of Object.values(PLACES).flat()) {
      expect(p.lat).toBeGreaterThan(32);
      expect(p.lat).toBeLessThan(43.5);
      expect(p.lng).toBeGreaterThan(-125);
      expect(p.lng).toBeLessThan(-114);
    }
  });
});
