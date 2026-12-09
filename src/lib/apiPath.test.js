import { describe, it, expect } from "vitest";
import { apiPath, isCitySlug } from "./apiPath";

describe("apiPath", () => {
  it("leaves normal values alone", () => {
    expect(apiPath`/cities/${"fresno-ca"}/reviews/me`).toBe("/cities/fresno-ca/reviews/me");
  });

  it("keeps a traversal attempt inside one segment", () => {
    // Unencoded this would resolve to DELETE /api/me.
    expect(apiPath`/cities/${"../me?"}/reviews/me`).toBe("/cities/..%2Fme%3F/reviews/me");
  });

  it("refuses empty and dot segments", () => {
    for (const bad of ["", ".", "..", null, undefined]) {
      expect(() => apiPath`/me/favorites/${bad}`).toThrow(/unsafe path segment/);
    }
  });
});

describe("isCitySlug", () => {
  it("accepts real slugs and rejects anything else", () => {
    expect(isCitySlug("san-luis-obispo-ca")).toBe(true);
    for (const bad of ["../me?", "..", "Fresno", "a", "x/y", undefined]) expect(isCitySlug(bad)).toBe(false);
  });
});
