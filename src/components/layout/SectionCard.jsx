import * as React from "react";
import { cn } from "@/utils/utils";

/**
 * Reusable section wrapper - contains various chunks of content per page
 */
export default function SectionCard({
  icon: Icon,
  title,
  subtitle,
  action,
  children,
  className,
  contentClassName,
  showHeader = true,
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-line bg-white px-5 py-5 sm:px-6",
        className,
      )}
    >
      {showHeader ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {Icon ? <Icon className="h-[18px] w-[18px] text-sky-deep" /> : null}
              <h2 className="truncate text-lg font-semibold text-ink">
                {title}
              </h2>
            </div>
            {subtitle ? (
              <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
            ) : null}
          </div>
          {action ? (
            <div className="sm:shrink-0">
              <div className="flex flex-wrap gap-2 sm:justify-end">
                {action}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className={cn(showHeader ? "mt-4" : "", contentClassName)}>
        {children}
      </div>
    </div>
  );
}
