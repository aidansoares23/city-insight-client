import { describe, expect, it } from "vitest";
import { bestIndex, countBeaten, rankSentence, rowOffset, swarmRows, temperatureRange, unitPosition, weatherSentence } from "./charts";

const SLO = [[65,44,6.5],[65,44,6.8],[67,46,5.3],[69,47,2.7],[72,49,1.1],[76,52,0.4],[78,54,0.1],[80,55,0],[80,54,0.2],[78,52,1.6],[71,47,3.2],[64,44,5.3]];

describe("unitPosition", () => {
  it("maps into 0–1 and clamps", () => {
    expect(unitPosition(5, 0, 10)).toBe(0.5);
    expect(unitPosition(-1, 0, 10)).toBe(0);
    expect(unitPosition(11, 0, 10)).toBe(1);
  });
  it("centres when there is no range", () => {
    expect(unitPosition(3, 3, 3)).toBe(0.5);
  });
});

describe("swarmRows", () => {
  it("keeps spaced dots on the line", () => {
    expect(swarmRows([0, 20, 40], 10)).toEqual([0, 0, 0]);
  });
  it("stacks dots that would touch, whatever order they come in", () => {
    expect(swarmRows([5, 0, 3], 10)).toEqual([2, 0, 1]);
  });
  it("reuses the line once there is room again", () => {
    expect(swarmRows([0, 4, 12], 10)).toEqual([0, 1, 0]);
  });
});

describe("rowOffset", () => {
  it("alternates above and below the line", () => {
    expect([0, 1, 2, 3, 4].map(rowOffset)).toEqual([0, -1, 1, -2, 2]);
  });
});

describe("countBeaten", () => {
  it("counts by the right direction and skips ties", () => {
    expect(countBeaten([1, 2, 3, 3], 2, "low")).toBe(2);
    expect(countBeaten([1, 2, 3, 3], 2, "high")).toBe(1);
  });
  it("is null without a value", () => {
    expect(countBeaten([1, 2], null, "low")).toBeNull();
  });
});

describe("rankSentence", () => {
  const upTo = (n) => Array.from({ length: n }, (_, i) => i + 1);
  it("gives a share of the other cities", () => {
    expect(rankSentence(upTo(5), 3, "high", "Safer than")).toBe("Safer than 50% of the cities we cover");
    expect(rankSentence(upTo(5), 2, "low", "Cheaper than")).toBe("Cheaper than 75% of the cities we cover");
  });
  it("says so when it beats every other city", () => {
    expect(rankSentence(upTo(5), 5, "high", "Safer than")).toBe("Safer than every other city we cover");
  });
  it("never claims 100% when a tie keeps it from first, or 0% when it beats one", () => {
    expect(rankSentence([...upTo(299), 299], 299, "high", "Safer than")).toBe("Safer than 99% of the cities we cover");
    expect(rankSentence(upTo(300), 2, "high", "Safer than")).toBe("Safer than 1% of the cities we cover");
  });
  it("is null in last place, without a value or without a direction", () => {
    expect(rankSentence(upTo(5), 1, "high", "Safer than")).toBeNull();
    expect(rankSentence(upTo(5), null, "high", "Safer than")).toBeNull();
    expect(rankSentence(upTo(5), 3, null, "Safer than")).toBeNull();
    expect(rankSentence([3], 3, "high", "Safer than")).toBeNull();
  });
});

describe("weatherSentence", () => {
  it("describes San Luis Obispo", () => {
    expect(weatherSentence(SLO)).toBe("Highs from 64°F to 80°F. Warmest in Aug and Sep. About 33 rainy days, mostly Nov to Mar.");
  });
  it("handles a dry year", () => {
    const dry = SLO.map(([h, l]) => [h, l, 0.2]);
    expect(weatherSentence(dry)).toMatch(/Almost never rains\.$/);
  });
  it("is empty without twelve months", () => {
    expect(weatherSentence([])).toBe("");
    expect(weatherSentence(null)).toBe("");
  });
});

describe("temperatureRange", () => {
  it("rounds out to tens across every city", () => {
    expect(temperatureRange([SLO, [[101, 38, 0]]])).toEqual([30, 110]);
  });
  it("has a default", () => {
    expect(temperatureRange([])).toEqual([30, 90]);
  });
});

describe("bestIndex", () => {
  it("picks the single best by direction", () => {
    expect(bestIndex([3, 1, 2], "low")).toBe(1);
    expect(bestIndex([3, 1, 2], "high")).toBe(0);
  });
  it("is null on a tie, missing data or no direction", () => {
    expect(bestIndex([1, 1, 2], "low")).toBeNull();
    expect(bestIndex([1, null], "low")).toBeNull();
    expect(bestIndex([1, 2], null)).toBeNull();
  });
});
