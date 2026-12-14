import { describe, expect, it } from "vitest";
import { describeChange, fmtUsd, reportSummary, timeAgo } from "./admin";

describe("timeAgo", () => {
  const now = Date.parse("2026-12-08T12:00:00Z");
  it("rounds to the largest sensible unit", () => {
    expect(timeAgo("2026-12-08T11:59:30Z", now)).toBe("just now");
    expect(timeAgo("2026-12-08T11:55:00Z", now)).toBe("5 min ago");
    expect(timeAgo("2026-12-08T09:00:00Z", now)).toBe("3 hours ago");
    expect(timeAgo("2026-12-07T12:00:00Z", now)).toBe("1 day ago");
    expect(timeAgo("2026-04-08T00:00:00Z", now)).toBe("8 months ago");
  });
  it("is empty for missing dates", () => {
    expect(timeAgo(null, now)).toBe("");
  });
});

describe("fmtUsd", () => {
  it("shows tiny AI costs honestly", () => {
    expect(fmtUsd(0)).toBe("$0");
    expect(fmtUsd(0.0021)).toBe("<$0.01");
    expect(fmtUsd(0.432)).toBe("$0.43");
  });
});

describe("describeChange", () => {
  it("formats money and plain numbers", () => {
    expect(describeChange({ field: "medianRent", before: 2000, after: 2100 })).toEqual({
      label: "Median rent",
      before: "$2,000",
      after: "$2,100",
    });
    expect(describeChange({ field: "population", before: null, after: 1234 }).before).toBe("—");
  });
});

describe("data history labels", () => {
  it("lists only changed fields, formatted", async () => {
    const { changedFields, sourceLabel } = await import("./admin");
    expect(changedFields({ safetyScore: 8.8, population: 93268 }, { safetyScore: 5.6, population: 93268 })).toEqual([
      { label: "Safety score", before: "8.8", after: "5.6" },
    ]);
    expect(changedFields({ score: 74, version: "v4" }, { score: 85, version: "v5" }).map((f) => f.after)).toEqual(["85", "v5"]);
    expect(sourceLabel("cli: safety-api")).toBe("FBI safety sync");
    expect(sourceLabel("admin resync (fbi)")).toBe("Admin resync (fbi)");
  });
});

describe("reportSummary", () => {
  it("counts reports and lists reasons, most common first", () => {
    expect(reportSummary({ count: 3, reasons: { spam: 1, offensive: 2 } })).toMatch(/^3 reports: .+ \(2\), .+$/);
    expect(reportSummary({ count: 1, reasons: { other: 1 } })).toMatch(/^1 report: /);
  });
});
