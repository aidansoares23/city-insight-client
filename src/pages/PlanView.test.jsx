import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import PlanView from "./PlanView";

const plan = {
  id: "p1",
  createdAt: "2026-12-24T22:50:11.927Z",
  intake: { housing: "rent" },
  checklistDone: [0],
  result: {
    summary: "Rocklin stands out for safety.",
    relaxed: ["budget"],
    fallback: false,
    today: { cost: 1500, source: "you", slug: "chico-ca", name: "Chico" },
    assumptions: null,
    shortlist: [
      {
        slug: "rocklin-ca",
        name: "Rocklin",
        why: "Safest of the candidates.",
        tradeoffs: "Costs the most.",
        localQuote: "The trails behind the high school are great.",
        askLocals: "Which elementary schools do parents like?",
        facts: { housingCost: 2258, vsToday: 758, commuteMin: 30, safetyScore: 8.6, livabilityScore: 71, rentToIncome: 0.25 },
      },
      {
        slug: "west-sacramento-ca",
        name: "West Sacramento",
        why: "Cheapest and walkable.",
        tradeoffs: "",
        localQuote: null,
        askLocals: "",
        facts: { housingCost: 1665, vsToday: 165, commuteMin: 6, commuteEstimated: true, safetyScore: 7.7, livabilityScore: 64, rentToIncome: 0.31 },
      },
    ],
    checklist: [
      { when: "now", task: "Check the School Dashboard." },
      { when: "moving week", task: "Register your child for school." },
    ],
  },
};

function render() {
  const html = renderToString(
    <MemoryRouter initialEntries={[{ pathname: "/plans/p1", state: { plan } }]}>
      <Routes>
        <Route path="/plans/:id" element={<PlanView />} />
      </Routes>
    </MemoryRouter>,
  );
  return html.replace(/<!-- -->/g, "");
}

describe("PlanView", () => {
  it("renders a plan straight from router state: shortlist, numbers, quote, checklist", () => {
    const html = render();
    expect(html).toContain("Rocklin stands out for safety.");
    expect(html).toContain("loosened your budget (up to 20% over)");
    expect(html).toContain("$2,258/mo");
    expect(html).toContain("+$758 vs. now");
    expect(html).toContain("About 6 min (rough)");
    expect(html).toContain("The trails behind the high school are great.");
    expect(html).toContain("/cities/rocklin-ca?ask=Which%20elementary%20schools%20do%20parents%20like%3F#ask-a-local");
    expect(html).toContain("What you pay now");
    expect(html).toContain("/compare?a=rocklin-ca&amp;b=west-sacramento-ca");
    expect(html).toContain("Moving week");
    expect(html).toMatch(/type="checkbox"[^>]*checked=""/);
  });

  it("escapes model text rather than rendering it as HTML", () => {
    plan.result.shortlist[0].why = "<img src=x onerror=alert(1)>";
    const html = render();
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;img src=x");
  });
});
