// The optional questions on a review, and how the writer knows the city. The keys
// match the server's (src/lib/reviews.js): surprise, hiddenGem, goodFor; live, lived, visited.

export const ANSWER_MAX = 300;

export const REVIEW_QUESTIONS = [
  { key: "hiddenGem", label: "A spot most people miss", placeholder: "The taco truck behind the hardware store on Higuera…" },
  { key: "surprise", label: "What surprised you?", placeholder: "How foggy June gets, and how fast it burns off…" },
  { key: "goodFor", label: "Who would love it here, and who wouldn't?", placeholder: "Great if you hike and like quiet nights. Tough if you need a big job market…" },
];

export const CONNECTION_OPTIONS = [
  { kind: "live", label: "I live here" },
  { kind: "lived", label: "I used to live here" },
  { kind: "visited", label: "I've visited" },
];

const years = (n) => (n === 1 ? "1 year" : `${n} years`);

/** "Lives here · 6 years", "Lived here 3 years", "Visited", or null. */
export function connectionLabel(connection) {
  const n = Number.isInteger(connection?.years) && connection.years > 0 ? connection.years : null;
  switch (connection?.kind) {
    case "live":
      return n ? `Lives here · ${years(n)}` : "Lives here";
    case "lived":
      return n ? `Lived here ${years(n)}` : "Used to live here";
    case "visited":
      return "Visited";
    default:
      return null;
  }
}

/** The review's non-empty answers in display order, with their questions. */
export function answeredQuestions(review) {
  return REVIEW_QUESTIONS.map((q) => ({ ...q, text: String(review?.answers?.[q.key] ?? "").trim() })).filter(
    (q) => q.text,
  );
}

/**
 * Tips for the "From locals" strip: one answer per review (a hidden spot first), from
 * people who live or lived there before visitors, most helpful first.
 */
export function pickLocalTips(reviews, limit = 4) {
  const rank = { live: 0, lived: 1, visited: 2 };
  return (reviews ?? [])
    .map((r) => ({ review: r, answer: answeredQuestions(r)[0] }))
    .filter((t) => t.answer)
    .sort(
      (a, b) =>
        (rank[a.review.connection?.kind] ?? 3) - (rank[b.review.connection?.kind] ?? 3) ||
        (b.review.reactions?.helpful ?? 0) - (a.review.reactions?.helpful ?? 0),
    )
    .slice(0, limit);
}

/** API answers/connection -> editor form fields. */
export function answersToForm(review) {
  const answers = Object.fromEntries(REVIEW_QUESTIONS.map((q) => [q.key, review?.answers?.[q.key] ?? ""]));
  const connection = {
    kind: review?.connection?.kind ?? "",
    years: Number.isInteger(review?.connection?.years) ? String(review.connection.years) : "",
  };
  return { answers, connection };
}

/** Editor form fields -> API payload fields. */
export function answersFromForm(form) {
  const answers = {};
  for (const q of REVIEW_QUESTIONS) {
    const v = String(form.answers?.[q.key] ?? "").trim();
    if (v) answers[q.key] = v;
  }
  const kind = form.connection?.kind || null;
  const yearsNum = Number.parseInt(form.connection?.years, 10);
  const connection = kind
    ? { kind, years: kind !== "visited" && Number.isInteger(yearsNum) && yearsNum >= 0 && yearsNum <= 80 ? yearsNum : null }
    : null;
  return { answers: Object.keys(answers).length ? answers : null, connection };
}
