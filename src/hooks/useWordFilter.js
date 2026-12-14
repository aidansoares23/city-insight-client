import { useEffect, useState } from "react";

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

  useEffect(() => {
    let alive = true;
    loadFilter().then((mod) => alive && setFilter(mod), () => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const id = setTimeout(() => setSettled(text), delayMs);
    return () => clearTimeout(id);
  }, [text, delayMs]);

  // An emptied box clears at once; only new warnings wait for the pause.
  if (!filter || !text?.trim()) return false;
  return strict ? filter.hasBlockedWordsInName(settled) : filter.hasBlockedWords(settled);
}
