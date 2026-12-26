import { describe, it, expect } from "vitest";
import { interestMatches, parseInterests } from "@/lib/interests";
import { savedChanges } from "@/lib/me";
import { getaways } from "@/lib/yourCity";

const SLO = { slug: "san-luis-obispo-ca", lat: 35.28, lng: -120.66, oceanMiles: 9, population: 48000, comfortableDays: 300, warmDays: 80, walkIndex: 12 };

describe("interestMatches", () => {
  it("returns a phrase per matching interest, in list order", () => {
    const m = interestMatches(SLO, ["smallTown", "coast", "skiing", "mild"]);
    expect(m.map((x) => x.key)).toEqual(["coast", "mild", "smallTown"]);
    expect(m[0].text).toBe("Ocean 9 mi away");
  });

  it("names the nearest place for distance interests", () => {
    const [m] = interestMatches({ lat: 37.75, lng: -119.6 }, ["nationalParks"]);
    expect(m.text).toBe("Yosemite, under 5 mi");
  });

  it("is empty without a city or interests", () => {
    expect(interestMatches(null, ["coast"])).toEqual([]);
    expect(interestMatches(SLO, [])).toEqual([]);
  });

  it("parseInterests drops unknown keys", () => {
    expect(parseInterests(["coast", "nightlife"])).toEqual(["coast"]);
    expect(parseInterests("coast")).toBeNull();
  });
});

describe("savedChanges", () => {
  it("reports new reviews and rent moves of $25 or more", () => {
    expect(savedChanges({ reviewCount: 2, medianRent: 2000 }, { reviewCount: 5, medianRent: 2120 })).toEqual([
      "3 new reviews",
      "Rent up $120",
    ]);
    expect(savedChanges({ reviewCount: 2, medianRent: 2000 }, { reviewCount: 2, medianRent: 2010 })).toEqual([]);
    expect(savedChanges(null, { reviewCount: 9 })).toEqual([]);
  });
});

describe("getaways with interests", () => {
  it("moves cities that match up the list", () => {
    const home = { slug: "home", lat: 35.5, lng: -120.0 };
    const row = Array(12).fill([75, 50, 1]);
    const inland = { slug: "inland", lat: 35.6, lng: -119.6, oceanMiles: 60 };
    const coastal = { slug: "coastal", lat: 35.3, lng: -120.8, oceanMiles: 1 };
    const monthly = { home: row, inland: row, coastal: row };
    const plain = getaways({ home, cities: [inland, coastal], monthly, monthIndex: 0 });
    expect(plain[0].city.slug).toBe("inland");
    const tuned = getaways({ home, cities: [inland, coastal], monthly, monthIndex: 0, interests: ["coast"] });
    expect(tuned[0].city.slug).toBe("coastal");
    expect(tuned[0].matches[0].text).toBe("On the coast");
  });
});
