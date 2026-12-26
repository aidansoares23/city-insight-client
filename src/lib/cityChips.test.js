import { describe, expect, it } from "vitest";
import { cityChips } from "./cityChips";

const davisMetrics = { summerHighF: 93.1, comfortableDays: 184, walkIndex: 13.6, oceanMiles: 66.2 };

describe("cityChips", () => {
  it("puts picked highlights first and gives them the locals' count when they match", () => {
    const chips = cityChips({
      highlights: ["College town"],
      topTags: [{ tag: "bikeFriendly", count: 4 }, { tag: "collegeTown", count: 3 }],
      metrics: davisMetrics,
    });
    expect(chips[0]).toEqual({ label: "College town", count: 3, source: "picked" });
    expect(chips[1]).toEqual({ label: "Bike-friendly", count: 4, source: "locals" });
  });

  it("shows the same words once when a locals' tag matches a measured trait", () => {
    const chips = cityChips({ topTags: [{ tag: "hotSummers", count: 3 }], metrics: davisMetrics });
    expect(chips.filter((c) => c.label === "Hot summers")).toHaveLength(1);
    expect(chips.find((c) => c.label === "Hot summers").source).toBe("locals");
  });

  it("caps locals at three and the row at five", () => {
    const topTags = ["bikeFriendly", "collegeTown", "quietNights", "expensive", "greatFood"].map((tag) => ({ tag, count: 2 }));
    const chips = cityChips({ highlights: ["Wine country"], topTags, metrics: davisMetrics });
    expect(chips.filter((c) => c.source === "locals")).toHaveLength(3);
    expect(chips).toHaveLength(5);
  });

  it("falls back to measured traits for a city with no reviews or picks", () => {
    expect(cityChips({ metrics: davisMetrics }).map((c) => c.label)).toEqual([
      "Hot summers",
      "Walkable in places",
      "Inland",
    ]);
  });

  it("returns nothing without data", () => {
    expect(cityChips()).toEqual([]);
  });
});
