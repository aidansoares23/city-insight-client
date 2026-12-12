import { describe, it, expect } from "vitest";
import { numberedPlaces, placeSearchUrl } from "./maps";

describe("numberedPlaces", () => {
  it("numbers places by list position and skips ones without coordinates", () => {
    const out = numberedPlaces([
      { fsqId: "a", name: "Zoo", lat: 36.7, lng: -119.8, categories: ["Zoo"] },
      { fsqId: "b", name: "No coords", lat: null, lng: null },
      { name: "Park", lat: 36.8, lng: -119.7 },
    ]);
    expect(out).toEqual([
      { id: "a", number: 1, name: "Zoo", category: "Zoo", lat: 36.7, lng: -119.8 },
      { id: "Park", number: 3, name: "Park", category: null, lat: 36.8, lng: -119.7 },
    ]);
  });

  it("handles a missing list", () => {
    expect(numberedPlaces(undefined)).toEqual([]);
  });
});

describe("placeSearchUrl", () => {
  it("adds the city to the search when given", () => {
    expect(placeSearchUrl("Tower Theatre", "Fresno")).toBe(
      "https://www.google.com/maps/search/?api=1&query=Tower%20Theatre%2C%20Fresno",
    );
    expect(placeSearchUrl("Tower Theatre")).toContain("query=Tower%20Theatre");
  });
});
