import { useState } from "react";
import { Link } from "react-router-dom";
import BrandMark from "@/components/layout/BrandMark";
import FeedbackDialog from "@/components/layout/FeedbackDialog";

const LINKS = [
  { to: "/methodology", label: "How it works" },
  { to: "/privacy", label: "Privacy" },
  { to: "/terms", label: "Terms" },
];

export default function Footer() {
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  return (
    <footer className="mt-16 border-t border-line/70 bg-canvas">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
        <div className="space-y-2">
          <BrandMark />
          <p className="text-sm text-slate-500">
            California cities, through data and the people who live there.
            <br className="hidden sm:block" /> © {new Date().getFullYear()} · For educational purposes only.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
          {LINKS.map(({ to, label }) => (
            <Link key={to} to={to} className="transition-colors hover:text-ink">
              {label}
            </Link>
          ))}
          <button
            type="button"
            onClick={() => setFeedbackOpen(true)}
            className="transition-colors hover:text-ink"
          >
            Send feedback
          </button>
        </nav>
      </div>
      <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />
    </footer>
  );
}
