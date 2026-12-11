import { connectionLabel } from "@/lib/reviewPrompts";

/**
 * "From locals": a few short answers from reviews (a spot people miss, what
 * surprised them, who it suits), each with how the writer knows the city.
 */
export default function LocalTips({ tips }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {tips.map(({ review, answer }) => {
        const who = connectionLabel(review.connection);
        return (
          <li key={review.id} className="rounded-2xl bg-canvas px-5 py-5">
            <p className="text-xs font-medium text-slate-500">{answer.label}</p>
            <blockquote className="mt-2 whitespace-pre-wrap break-words text-[17px] leading-relaxed text-ink">
              {answer.text}
            </blockquote>
            {who && <p className="mt-3 text-xs font-medium text-sky-deep">{who}</p>}
          </li>
        );
      })}
    </ul>
  );
}
