/**
 * Shown under a text box whose text the server will refuse (see useBlockedWords).
 * Pair it with `aria-invalid` and `aria-describedby={id}` on the box.
 */
export default function BlockedWordNote({ id, show }) {
  return (
    <p id={id} aria-live="polite" className={show ? "mt-2 text-sm font-medium text-rose-700" : "sr-only"}>
      {show ? "That includes a word we don't allow (slurs, sexual terms or insults). Please rephrase it before posting." : null}
    </p>
  );
}

/** Border for a text box with a blocked word: overrides the usual line color. */
export const BLOCKED_FIELD = "border-rose-400 focus:border-rose-500 focus:ring-rose-100";
