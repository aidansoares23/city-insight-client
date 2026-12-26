import { describe, expect, it } from "vitest";
import {
  EMPTY_INTAKE,
  askLocalsLink,
  commuteLabel,
  compareLinkFor,
  fromSaved,
  groupChecklist,
  intakeProblem,
  problemStep,
  parseDollars,
  toRequest,
  vsTodayLabel,
} from "./plans";

const intake = (patch = {}) => ({ ...EMPTY_INTAKE, monthlyBudget: "2,400", ...patch });

describe("intake", () => {
  it("parses dollar boxes: commas and $ ok, blank is null, junk is NaN", () => {
    expect(parseDollars("$2,400")).toBe(2400);
    expect(parseDollars(" ")).toBeNull();
    expect(parseDollars("2400.50")).toBeNaN();
    expect(parseDollars("lots")).toBeNaN();
  });

  it("says what's missing before sending", () => {
    expect(intakeProblem(intake({ monthlyBudget: "" }))).toMatch(/budget/);
    expect(intakeProblem(intake({ monthlyBudget: "100" }))).toMatch(/between/);
    expect(intakeProblem(intake({ currentMonthlyHousing: "abc" }))).toMatch(/dollar/);
    expect(intakeProblem(intake({ notes: "x".repeat(501) }))).toMatch(/500/);
    expect(intakeProblem(intake())).toBe("");
  });

  it("points at the step where the problem can be fixed", () => {
    expect(problemStep(intake({ monthlyBudget: "" }))).toBe(1);
    expect(problemStep(intake({ currentMonthlyHousing: "abc" }))).toBe(0);
    expect(problemStep(intake({ sharesNow: true }))).toBe(0);
    expect(problemStep(intake({ notes: "x".repeat(501) }))).toBe(4);
    expect(problemStep(intake())).toBeNull();
  });

  it("sends numbers, trims notes, and drops the commute limit without a work city", () => {
    const req = toRequest(intake({ currentMonthlyHousing: "", notes: "  dog  ", maxCommuteMin: 45 }));
    expect(req).toMatchObject({ monthlyBudget: 2400, currentMonthlyHousing: null, notes: "dog", maxCommuteMin: null, workCity: null });
    expect(toRequest(intake({ workCity: "sacramento-ca", maxCommuteMin: 45 })).maxCommuteMin).toBe(45);
  });

  it("round-trips a saved plan's intake into the form", () => {
    const saved = toRequest(intake({ workCity: "davis-ca", household: { adults: 2, kids: 1 }, priorities: ["safety"] }));
    const form = fromSaved(saved);
    expect(form.monthlyBudget).toBe("2400");
    expect(form.currentMonthlyHousing).toBe("");
    expect(toRequest(form)).toEqual(saved);
  });
});

describe("shared rent", () => {
  it("needs your part and the whole rent, whole not less than your part", () => {
    expect(intakeProblem(intake({ sharesNow: true, currentWholeRent: "3000" }))).toMatch(/what you pay now/);
    expect(intakeProblem(intake({ sharesNow: true, currentMonthlyHousing: "1000" }))).toMatch(/whole place/);
    expect(intakeProblem(intake({ sharesNow: true, currentMonthlyHousing: "1000", currentWholeRent: "800" }))).toMatch(/less than/);
    expect(intakeProblem(intake({ sharesNow: true, currentMonthlyHousing: "1000", currentWholeRent: "3000" }))).toBe("");
  });

  it("sends the whole rent only when sharing, and shareNewPlace only for renting", () => {
    const base = { currentMonthlyHousing: "1000", currentWholeRent: "3,000" };
    expect(toRequest(intake({ ...base, sharesNow: true }))).toMatchObject({ currentWholeRent: 3000, shareNewPlace: true });
    expect(toRequest(intake({ ...base, sharesNow: true, shareNewPlace: false })).shareNewPlace).toBe(false);
    expect(toRequest(intake({ ...base, sharesNow: true, housing: "buy" })).shareNewPlace).toBe(false);
    expect(toRequest(intake({ ...base, sharesNow: false }))).toMatchObject({ currentWholeRent: null, shareNewPlace: false });
  });

  it("round-trips through a saved plan", () => {
    const saved = toRequest(intake({ sharesNow: true, currentMonthlyHousing: "1000", currentWholeRent: "3000", shareNewPlace: false }));
    const form = fromSaved(saved);
    expect(form.sharesNow).toBe(true);
    expect(toRequest(form)).toEqual(saved);
  });
});

describe("plan page helpers", () => {
  it("describes cost against today", () => {
    expect(vsTodayLabel(420)).toBe("+$420 vs. now");
    expect(vsTodayLabel(-180)).toBe("−$180 vs. now");
    expect(vsTodayLabel(10)).toBe("Same as now");
    expect(vsTodayLabel(null)).toBeNull();
  });

  it("describes the commute, flagging estimates", () => {
    expect(commuteLabel({ commuteMin: 22 })).toBe("22 min drive");
    expect(commuteLabel({ commuteMin: 40, commuteEstimated: true })).toBe("About 40 min (rough)");
    expect(commuteLabel({ commuteMin: 0 })).toBe("Same city as work");
    expect(commuteLabel({ commuteMin: null })).toBeNull();
  });

  it("links Compare for up to three cities, and Ask a local with the question filled in", () => {
    const list = ["a-ca", "b-ca", "c-ca", "d-ca"].map((slug) => ({ slug }));
    expect(compareLinkFor(list)).toBe("/compare?a=a-ca&b=b-ca&c=c-ca");
    expect(compareLinkFor(list.slice(0, 1))).toBeNull();
    expect(askLocalsLink("davis-ca", "Which schools?")).toBe("/cities/davis-ca?ask=Which%20schools%3F#ask-a-local");
    expect(askLocalsLink("davis-ca", "x".repeat(300)).length).toBeLessThan(260);
  });

  it("groups the checklist by phase in time order, keeping each item's index", () => {
    const groups = groupChecklist([
      { when: "moving week", task: "Pack" },
      { when: "now", task: "Visit" },
      { when: "now", task: "Budget" },
    ]);
    expect(groups.map((g) => g.label)).toEqual(["Now", "Moving week"]);
    expect(groups[0].items.map((i) => i.index)).toEqual([1, 2]);
  });
});
