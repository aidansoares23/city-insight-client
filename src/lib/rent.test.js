import { describe, expect, it } from "vitest";
import { acsPeriod, rentGap, rentPicture } from "./rent";

describe("rentPicture", () => {
  it("shares of your income and of the local family income", () => {
    const r = rentPicture({ medianRent: 2000, medianFamilyIncome: 120000, medianIncome: 60000 }, 80000);
    expect(r).toEqual({ rent: 2000, yourShare: 0.3, localIncome: 120000, localShare: 0.2 });
  });
  it("falls back to household income, and handles missing values", () => {
    expect(rentPicture({ medianRent: 1000, medianIncome: 60000 }, 0)).toEqual({
      rent: 1000, yourShare: null, localIncome: 60000, localShare: 0.2,
    });
    expect(rentPicture({ medianIncome: 60000 }, 70000)).toBeNull();
  });
});

describe("rentGap", () => {
  it("finds the cheapest and priciest and the yearly difference", () => {
    const g = rentGap([{ name: "A", rent: 1500 }, { name: "B", rent: 2100 }, { name: "C", rent: null }]);
    expect(g.cheapest.name).toBe("A");
    expect(g.priciest.name).toBe("B");
    expect(g.perYear).toBe(7200);
    expect(rentGap([{ rent: 1 }])).toBeNull();
  });
});

describe("acsPeriod", () => {
  it("turns the ACS release year into the five years it covers", () => {
    expect(acsPeriod("acs:2024")).toBe("2020–24");
    expect(acsPeriod("acs:2025:v1")).toBe("2021–25");
  });

  it("is null for anything else", () => {
    expect(acsPeriod(undefined)).toBeNull();
    expect(acsPeriod("census")).toBeNull();
    expect(acsPeriod("acs:19")).toBeNull();
  });
});
