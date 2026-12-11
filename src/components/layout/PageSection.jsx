import { cn } from "@/utils/utils";

/** Body style for long-form text sections (Terms, Privacy). */
const PROSE = "mt-5 max-w-2xl space-y-4 text-[15px] leading-relaxed text-slate-600";

/**
 * A titled page section: h2, optional subtitle, optional control on the right
 * (`aside`), then the content. With an `id` it is linkable (#id) and labelled by
 * its heading. `prose` styles the body for long-form text.
 */
export default function PageSection({
  id,
  title,
  subtitle,
  aside,
  className,
  bodyClassName = "mt-6",
  prose = false,
  children,
}) {
  const titleId = id ? `${id}-title` : undefined;
  return (
    <section id={id} aria-labelledby={titleId} className={cn(id && "scroll-mt-24", className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id={titleId} className="text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">
            {title}
          </h2>
          {subtitle ? <p className="mt-1 max-w-2xl leading-relaxed text-slate-500">{subtitle}</p> : null}
        </div>
        {aside ? <div className="shrink-0">{aside}</div> : null}
      </div>
      <div className={prose ? PROSE : bodyClassName}>{children}</div>
    </section>
  );
}
