// The optional parts of a review: questions, how the writer knows the city, tags and
// life stage. Keys match the server's (src/lib/reviews.js); labels live only here.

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

/** Short facts a writer can tick; the city page counts them ("You need a car · 12"). */
export const REVIEW_TAGS = [
  { key: "carNeeded", label: "You need a car" },
  { key: "walkable", label: "Walkable" },
  { key: "goodTransit", label: "Good public transit" },
  { key: "bikeFriendly", label: "Bike-friendly" },
  { key: "nearBeach", label: "Close to the beach" },
  { key: "greatOutdoors", label: "Great outdoors" },
  { key: "greatFood", label: "Great food" },
  { key: "nightlife", label: "Lively nightlife" },
  { key: "quietNights", label: "Quiet at night" },
  { key: "artsAndMusic", label: "Arts and live music" },
  { key: "goodForFamilies", label: "Good for families" },
  { key: "goodForRemoteWork", label: "Good for remote work" },
  { key: "collegeTown", label: "College town" },
  { key: "goodJobMarket", label: "Good job market" },
  { key: "friendlyPeople", label: "Friendly people" },
  { key: "feelsSafe", label: "Feels safe" },
  { key: "goodValue", label: "Good value" },
  { key: "expensive", label: "Expensive" },
  { key: "hotSummers", label: "Hot summers" },
  { key: "mildWeather", label: "Mild weather" },
  { key: "foggy", label: "Foggy" },
  { key: "smokySeasons", label: "Smoky or hazy seasons" },
  { key: "badTraffic", label: "Bad traffic" },
];
export const MAX_TAGS = 6;
const TAG_LABELS = Object.fromEntries(REVIEW_TAGS.map((t) => [t.key, t.label]));

/** The label for a tag key, or null for one this build doesn't know. */
export function tagLabel(key) {
  return TAG_LABELS[key] ?? null;
}

export const LIFE_STAGE_OPTIONS = [
  { key: "student", label: "Student" },
  { key: "youngProfessional", label: "Early career" },
  { key: "family", label: "Family with kids" },
  { key: "remoteWorker", label: "Works remotely" },
  { key: "retired", label: "Retired" },
];
const LIFE_STAGE_LABELS = Object.fromEntries(LIFE_STAGE_OPTIONS.map((o) => [o.key, o.label]));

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

/** Who wrote it: "Lives here · 6 years · Family with kids", or null when they didn't say. */
export function reviewerLabel(review) {
  const parts = [connectionLabel(review?.connection), LIFE_STAGE_LABELS[review?.lifeStage] ?? null].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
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

/** API answers, connection, tags and life stage -> editor form fields. */
export function answersToForm(review) {
  const answers = Object.fromEntries(REVIEW_QUESTIONS.map((q) => [q.key, review?.answers?.[q.key] ?? ""]));
  const connection = {
    kind: review?.connection?.kind ?? "",
    years: Number.isInteger(review?.connection?.years) ? String(review.connection.years) : "",
  };
  const tags = (review?.tags ?? []).filter((t) => TAG_LABELS[t]);
  const lifeStage = LIFE_STAGE_LABELS[review?.lifeStage] ? review.lifeStage : "";
  return { answers, connection, tags, lifeStage };
}

/** Editor form fields -> API payload fields (tags in the list's order, at most MAX_TAGS). */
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
  const tags = REVIEW_TAGS.map((t) => t.key).filter((k) => form.tags?.includes(k)).slice(0, MAX_TAGS);
  return {
    answers: Object.keys(answers).length ? answers : null,
    connection,
    tags,
    lifeStage: LIFE_STAGE_LABELS[form.lifeStage] ? form.lifeStage : null,
  };
}
