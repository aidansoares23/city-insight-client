import { useRef, useState } from "react";
import { COMFORT_HIGH_F, MONTH_NAMES, monthShort, temperatureRange, unitPosition } from "@/lib/charts";

const PLOT_H = 184; // px, the temperature area
const PAD = 18; // px kept clear above and below the scale, for the warmest and coldest labels
const RAIN_H = 32; // px, tallest rain bar
const RAIN_MAX = 8; // rainy days in a month that fill RAIN_H

/** "about 7 rainy days": the normals are averages, so whole days read better. */
const rainyDays = (rain) => {
  const n = Math.round(rain);
  return `${n === 0 && rain > 0 ? "under 1" : `about ${n}`} rainy ${n === 1 ? "day" : "days"}`;
};
const monthLabel = ([high, low, rain], i) => `${MONTH_NAMES[i]}: high ${high}°F, low ${low}°F, ${rainyDays(rain)}`;

/**
 * A year of weather: one bar per month from the average low to the average high, over a
 * pale band where highs are comfortable, with that month's rainy days underneath.
 * `months` = 12 × [high °F, low °F, rainy days]. Pass `range` to share one scale
 * between several charts (Compare).
 *
 * A line above the chart reads out one month, starting with this one. Hover, tap or the
 * arrow keys choose another: each month is a button, and the chart is a single tab stop.
 */
export default function YearOfWeather({ months, color = "#4797c2", name, range }) {
  const [selected, setSelected] = useState(() => new Date().getMonth());
  const buttons = useRef([]);
  const [lo, hi] = range ?? temperatureRange([months]);
  const y = (t) => PAD + (1 - unitPosition(t, lo, hi)) * (PLOT_H - 2 * PAD);
  const ticks = [];
  for (let t = lo; t <= hi; t += 10) ticks.push(t);

  const highs = months.map((m) => m[0]);
  const lows = months.map((m) => m[1]);
  const warmest = highs.lastIndexOf(Math.max(...highs));
  const coldest = lows.indexOf(Math.min(...lows));
  const bandTop = y(Math.min(COMFORT_HIGH_F[1], hi));
  const bandBottom = y(Math.max(COMFORT_HIGH_F[0], lo));
  const [high, low, rain] = months[selected];
  const isNow = selected === new Date().getMonth();

  const choose = (i, focus = false) => {
    const next = (i + 12) % 12;
    setSelected(next);
    if (focus) buttons.current[next]?.focus();
  };
  const onKeyDown = (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step) choose(selected + step, true);
    else if (e.key === "Home") choose(0, true);
    else if (e.key === "End") choose(11, true);
    else return;
    e.preventDefault();
  };

  return (
    <figure className="m-0">
      {/* Readout for the chosen month */}
      <p aria-live="polite" className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-0.5 pl-9 text-sm text-slate-600">
        <span className="font-semibold text-ink">
          {MONTH_NAMES[selected]}
          {isNow && <span className="font-normal text-slate-500"> (now)</span>}
        </span>
        <span className="tabular-nums">
          High {high}°, low {low}°
        </span>
        <span className="tabular-nums">{rain === 0 ? "No rainy days" : rainyDays(rain).replace(/^./, (c) => c.toUpperCase())}</span>
      </p>

      <div className="flex">
        {/* Axis gutter: temperatures, then the rain row's label */}
        <div aria-hidden="true" className="w-9 shrink-0">
          <div className="relative" style={{ height: PLOT_H }}>
            {ticks.map((t) => (
              <span key={t} className="absolute right-2 -translate-y-1/2 text-[11px] tabular-nums text-slate-500" style={{ top: y(t) }}>
                {t}°
              </span>
            ))}
          </div>
          <div className="mt-2 flex items-end justify-end pr-2 text-[11px] text-slate-500" style={{ height: RAIN_H }}>
            Rain
          </div>
        </div>

        <div className="relative min-w-0 flex-1">
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0" style={{ height: PLOT_H }}>
            <div className="absolute inset-x-0 rounded-md bg-sky-wash/70" style={{ top: bandTop, height: bandBottom - bandTop }} />
            {ticks.map((t) => (
              <div key={t} className="absolute inset-x-0 h-px bg-line/70" style={{ top: y(t) }} />
            ))}
          </div>

          <div
            role="group"
            aria-label={`Weather by month${name ? ` in ${name}` : ""}. Use the arrow keys to choose a month.`}
            className="relative grid grid-cols-12"
            onKeyDown={onKeyDown}
          >
            {months.map((m, i) => {
              const [h, l, r] = m;
              const on = i === selected;
              return (
                <button
                  key={i}
                  ref={(el) => (buttons.current[i] = el)}
                  type="button"
                  tabIndex={on ? 0 : -1}
                  aria-pressed={on}
                  aria-label={monthLabel(m, i)}
                  onClick={() => choose(i)}
                  onMouseEnter={() => choose(i)}
                  className="group relative rounded-md outline-none focus-visible:ring-2 focus-visible:ring-sky-deep"
                >
                  <span aria-hidden="true" className="relative block" style={{ height: PLOT_H }}>
                    <span
                      className="absolute left-1/2 w-2.5 -translate-x-1/2 rounded-full ring-2 ring-white transition-[box-shadow,opacity] sm:w-3.5"
                      style={{
                        top: y(h),
                        height: Math.max(y(l) - y(h), 4),
                        backgroundColor: color,
                        opacity: on ? 1 : 0.8,
                        boxShadow: on ? `0 0 0 4px ${color}40` : undefined,
                      }}
                    />
                    {(i === warmest || on) && (
                      <span className="absolute left-1/2 -translate-x-1/2 text-xs font-semibold tabular-nums text-ink" style={{ top: y(h) - 20 }}>
                        {h}°
                      </span>
                    )}
                    {(i === coldest || on) && (
                      <span className="absolute left-1/2 -translate-x-1/2 text-xs font-semibold tabular-nums text-ink" style={{ top: y(l) + 4 }}>
                        {l}°
                      </span>
                    )}
                  </span>

                  {/* Rainy days */}
                  <span aria-hidden="true" className="mt-2 flex items-end justify-center border-b border-line" style={{ height: RAIN_H }}>
                    <span
                      className="block w-2.5 rounded-t-sm sm:w-3.5"
                      style={{
                        height: r > 0 ? Math.max((Math.min(r, RAIN_MAX) / RAIN_MAX) * RAIN_H, 2) : 0,
                        backgroundColor: on ? `${color}aa` : `${color}55`,
                      }}
                    />
                  </span>

                  {/* Month */}
                  <span
                    aria-hidden="true"
                    className={`block pt-1.5 pb-1 text-center text-[11px] ${on ? "font-semibold text-ink" : "text-slate-500"}`}
                  >
                    <span className="sm:hidden">{MONTH_NAMES[i][0]}</span>
                    <span className="hidden sm:inline">{monthShort(i)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <figcaption className="mt-3 flex flex-wrap gap-x-5 gap-y-1 pl-9 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-3 w-1.5 rounded-full" style={{ backgroundColor: color }} />
          Average low to high
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-3 w-4 rounded-sm bg-sky-wash" />
          Comfortable highs, {COMFORT_HIGH_F[0]}–{COMFORT_HIGH_F[1]}°F
        </span>
      </figcaption>
    </figure>
  );
}
