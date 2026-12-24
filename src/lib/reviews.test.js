import { beforeEach, describe, expect, it, vi } from "vitest";

const get = vi.fn();
vi.mock("@/services/api", () => ({ default: { get: (...args) => get(...args) } }));

const { fetchMyReviewStatus } = await import("./reviews");

describe("fetchMyReviewStatus", () => {
  beforeEach(() => get.mockReset());

  it("returns the review and takenDown false for a live review", async () => {
    get.mockResolvedValue({ data: { review: { id: "r1" }, takenDown: false } });
    expect(await fetchMyReviewStatus("fresno-ca")).toEqual({ review: { id: "r1" }, takenDown: false });
    expect(get).toHaveBeenCalledWith("/cities/fresno-ca/reviews/me");
  });

  it("says takenDown when a moderator removed the last review", async () => {
    get.mockResolvedValue({ data: { review: null, takenDown: true } });
    expect(await fetchMyReviewStatus("fresno-ca")).toEqual({ review: null, takenDown: true });
  });

  it("treats an older server's reply (no takenDown) as not taken down", async () => {
    get.mockResolvedValue({ data: { review: null } });
    expect(await fetchMyReviewStatus("fresno-ca")).toEqual({ review: null, takenDown: false });
  });
});
