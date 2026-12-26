import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CITIES_WITH_PHOTOS, getCityPhoto } from "./city-photos";

describe("lead photos", () => {
  // A missing file shows the drawn skyline instead. For a missing `medium`: npm run banner-photos
  it("every city with a lead photo has all three sizes", () => {
    const missing = CITIES_WITH_PHOTOS.flatMap((slug) => {
      const { src, medium, small } = getCityPhoto(slug);
      return [src, medium, small].filter((path) => !existsSync(`public${path}`));
    });
    expect(missing).toEqual([]);
  });
});
