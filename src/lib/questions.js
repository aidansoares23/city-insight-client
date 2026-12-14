import api from "@/services/api";
import { apiPath } from "@/lib/apiPath";

/** Limits the server enforces, mirrored so the form can count down. */
export const QUESTION_MAX = 200;
export const ANSWER_MAX = 500;

/** A city's questions for locals, unanswered first. */
export function fetchQuestions(slug) {
  return api.get(apiPath`/cities/${slug}/questions`).then((res) => res.data?.questions ?? []);
}

/** Asks a question; resolves to the new question. */
export function askQuestion(slug, text) {
  return api.post(apiPath`/cities/${slug}/questions`, { text }).then((res) => res.data.question);
}

/** Answers (or replaces your answer to) a question; resolves to the updated question. */
export function answerQuestion(slug, questionId, { text, connection }) {
  return api
    .post(apiPath`/cities/${slug}/questions/${questionId}/answers`, { text, connection })
    .then((res) => res.data.question);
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
