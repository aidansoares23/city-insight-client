import api from "@/services/api";
import { apiPath } from "@/lib/apiPath";

/** Limits the server enforces, mirrored so the form can count down. */
export const QUESTION_MAX = 200;
export const ANSWER_MAX = 500;

/**
 * The list is cached by the browser and the CDN for a few minutes. After this tab posts
 * to a city, fetch past those caches for a while so the post doesn't seem to vanish on
 * the next visit. The server ignores `fresh`; it only makes a different URL.
 */
const FRESH_MS = 6 * 60 * 1000;
const wroteAt = new Map();
const noteWrite = (slug) => wroteAt.set(slug, Date.now());

/** A city's questions for locals, unanswered first. */
export function fetchQuestions(slug) {
  const last = wroteAt.get(slug);
  const params = last && Date.now() - last < FRESH_MS ? { fresh: last } : undefined;
  return api.get(apiPath`/cities/${slug}/questions`, { params }).then((res) => res.data?.questions ?? []);
}

/** Whole years from the answer form's box: a number from 0 to 99, null when blank, NaN when not valid. */
export function parseYears(value) {
  const v = String(value ?? "").trim();
  if (!v) return null;
  const n = Number(v);
  return /^\d{1,2}$/.test(v) && n >= 0 && n <= 99 ? n : NaN;
}

/** Asks a question; resolves to the new question. */
export function askQuestion(slug, text) {
  return api.post(apiPath`/cities/${slug}/questions`, { text: text.trim() }).then((res) => {
    noteWrite(slug);
    return res.data.question;
  });
}

/** Answers (or replaces your answer to) a question; resolves to the updated question. */
export function answerQuestion(slug, questionId, { text, connection }) {
  return api
    .post(apiPath`/cities/${slug}/questions/${questionId}/answers`, { text: text.trim(), connection })
    .then((res) => {
      noteWrite(slug);
      return res.data.question;
    });
}

/**
 * Reports a question, or one of its answers when `answerId` is given. The server
 * refuses your own post (403) with a message the dialog shows.
 */
export function reportQuestionPost(slug, { questionId, answerId }, { reason, note }) {
  const path = answerId
    ? apiPath`/cities/${slug}/questions/${questionId}/answers/${answerId}/report`
    : apiPath`/cities/${slug}/questions/${questionId}/report`;
  return api.post(path, { reason, note: note?.trim() || null });
}

/** Puts `updated` in place of the question with its id, or first when it's new. */
export function mergeQuestion(questions, updated) {
  const list = questions ?? [];
  return list.some((q) => q.id === updated.id)
    ? list.map((q) => (q.id === updated.id ? updated : q))
    : [updated, ...list];
}
