import { useState } from "react";
import { Link } from "react-router-dom";
import BrandMark from "@/components/layout/BrandMark";
import FeedbackDialog from "@/components/layout/FeedbackDialog";

const LINKS = [
  { to: "/methodology", label: "How it works" },
  { to: "/privacy", label: "Privacy" },
  { to: "/terms", label: "Terms" },
];

/** Full-height tap targets on phones; inline text links on wider screens. */
const LINK_CLASS = "inline-flex min-h-11 items-center transition-colors hover:text-ink sm:min-h-0";

export default function Footer() {
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  return (
    <footer className="mt-16 border-t border-line/70 bg-canvas">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
        <div className="space-y-2">
          <BrandMark />
          <p className="text-sm text-slate-500">
            California cities, through data and the people who live there.
            <br className="hidden sm:block" /> © {new Date().getFullYear()} · Built on public data. Not financial or real estate advice.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 text-sm sm:gap-y-2 text-slate-600">
          {LINKS.map(({ to, label }) => (
            <Link key={to} to={to} className={LINK_CLASS}>
              {label}
            </Link>
          ))}
          <button
            type="button"
            onClick={() => setFeedbackOpen(true)}
            className={LINK_CLASS}
          >
            Send feedback
          </button>
        </nav>
      </div>
      <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />
    </footer>
  );
}
