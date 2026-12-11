import { describe, it, expect } from "vitest";
import { REPORT_REASONS, reportReview } from "./reactions";

describe("report reasons", () => {
  it("match the server's keys (src/services/reportService.js)", () => {
    expect(REPORT_REASONS.map((r) => r.key)).toEqual(["spam", "offensive", "personalInfo", "notAboutCity", "other"]);
  });

  it("reportReview needs a city, a review and a reason", () => {
    expect(() => reportReview("fresno-ca", "abc", {})).toThrow(/missing params/);
  });
});
