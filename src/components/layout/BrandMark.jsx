import { Link } from "react-router-dom";
import { cn } from "@/utils/utils";

/** The City Insight logo (pin + skyline + rising bars) with the wordmark. `wordmarkClassName` can hide the words at some widths. */
export default function BrandMark({ className, wordmarkClassName, compact = false }) {
  return (
    <Link
      to="/"
      aria-label="City Insight home"
      className={cn(
        "group inline-flex items-center gap-2 rounded-xl no-underline outline-none",
        "focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-2",
        className,
      )}
    >
      <img
        src="/city-insight-logo-128.png"
        alt=""
        width="27"
        height="32"
        className="h-8 w-auto transition-transform duration-300 group-hover:-translate-y-0.5"
      />
      {!compact && (
        <span className={cn("text-[19px] font-semibold tracking-[-0.02em] text-ink", wordmarkClassName)}>
          City Insight
        </span>
      )}
    </Link>
  );
}
