import { describe, it, expect } from "vitest";
import { thisMonth, getaways, getawayReason, discomfort, monthWords, inSeason } from "@/lib/yourCity";

const SLO = [[65,44,6.5],[65,44,6.8],[67,46,5.3],[69,47,2.7],[72,49,1.1],[76,52,0.4],[78,54,0.1],[80,55,0],[80,54,0.2],[78,52,1.6],[71,47,3.2],[64,44,5.3]];
const FRESNO = [[55,41,4.8],[61,43,5.2],[68,47,4.1],[74,51,2.4],[83,58,1.3],[91,64,0.4],[98,69,0.1],[97,68,0],[91,63,0.2],[79,55,1.1],[65,45,2.4],[55,40,4.3]];

describe("thisMonth", () => {
  it("describes the month, the next one and the nicest months", () => {
    const july = thisMonth(FRESNO, 6);
    expect(july.words).toBe("Hot and dry");
    expect(july.high).toBe(98);
    expect(july.nextLine).toBe("August is much the same.");
    expect(july.niceLine).toBe("Nicest months: April, October and November.");
  });

  it("says how the next month differs", () => {
    expect(thisMonth(FRESNO, 3).nextLine).toBe("May runs about 9° warmer.");
  });

  it("returns null without twelve months", () => {
    expect(thisMonth(null, 0)).toBeNull();
    expect(thisMonth([[1, 2, 3]], 0)).toBeNull();
  });
});

describe("discomfort and monthWords", () => {
  it("is zero for a mild dry month and grows with heat and rain", () => {
    expect(discomfort([72, 50, 0])).toBe(0);
    expect(discomfort([98, 69, 0])).toBeGreaterThan(discomfort([72, 50, 3]));
    expect(monthWords([64, 44, 6.5])).toBe("Cool and wet");
  });
});

describe("getaways", () => {
  const home = { slug: "fresno-ca", name: "Fresno", lat: 36.74, lng: -119.79 };
  const cities = [
    home,
    { slug: "clovis-ca", name: "Clovis", lat: 36.82, lng: -119.7 }, // under 10 mi
    { slug: "san-luis-obispo-ca", name: "San Luis Obispo", lat: 35.28, lng: -120.66 },
    { slug: "visalia-ca", name: "Visalia", lat: 36.33, lng: -119.29 },
    { slug: "los-angeles-ca", name: "Los Angeles", lat: 34.05, lng: -118.24 }, // past 150 mi
  ];
  const monthly = { "fresno-ca": FRESNO, "clovis-ca": FRESNO, "san-luis-obispo-ca": SLO, "visalia-ca": FRESNO, "los-angeles-ca": SLO };

  it("ranks by this month's weather within a day trip, skipping home and next door", () => {
    const july = getaways({ home, cities, monthly, monthIndex: 6 });
    expect(july.map((g) => g.city.slug)).toEqual(["san-luis-obispo-ca", "visalia-ca"]);
    expect(july[0].reason).toBe("Highs around 78°, almost no rain. 20° cooler than home");
  });

  it("returns nothing without home coordinates", () => {
    expect(getaways({ home: { slug: "x" }, cities, monthly, monthIndex: 0 })).toEqual([]);
  });
});

describe("getawayReason", () => {
  it("mentions dryness when temperatures match", () => {
    expect(getawayReason([66, 45, 2], [65, 44, 6])).toBe("Highs around 66°, about 2 rainy days. Drier than home");
  });
});

describe("inSeason", () => {
  it("suggests skiing in winter and parks in summer", () => {
    expect(inSeason(36.74, -119.79, 0)[0].kind).toBe("Ski season");
    expect(inSeason(36.74, -119.79, 6)[0].kind).toBe("National park");
    expect(inSeason(36.74, -119.79, 10).map((p) => p.kind)).toEqual(["Theme park"]);
  });
});
