import { useEffect, useState } from "react";

/** Border for a text box this hook flags: overrides the usual line color (merge with `cn`). */
export const BLOCKED_FIELD = "border-rose-400 focus:border-rose-500 focus:ring-rose-100";

let loading;
const loadFilter = () => (loading ??= import("@/lib/textFilter"));

/**
 * Whether `text` has a word the server will refuse, checked as the person types.
 * Waits until they pause (`delayMs`), so a half-typed word ("Cum" on the way to
 * "Cumberland") doesn't flash a warning. `strict` uses the display-name list.
 * False until the word list has loaded; the server still checks every post.
 */
export function useBlockedWords(text, { strict = false, delayMs = 400 } = {}) {
  const [filter, setFilter] = useState(null);
  const [settled, setSettled] = useState(text);

  // Fetch the word list once there's something to check, not on every page with a box.
  const hasText = !!text?.trim();
  useEffect(() => {
    if (!hasText || filter) return undefined;
    let alive = true;
    loadFilter().then((mod) => alive && setFilter(mod), () => {});
    return () => {
      alive = false;
    };
  }, [hasText, filter]);

  useEffect(() => {
    const id = setTimeout(() => setSettled(text), delayMs);
    return () => clearTimeout(id);
  }, [text, delayMs]);

  // An emptied box clears at once; only new warnings wait for the pause.
  if (!filter || !hasText) return false;
  return strict ? filter.hasBlockedWordsInName(settled) : filter.hasBlockedWords(settled);
}
