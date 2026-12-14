import { useState } from "react";
import { COMFORT_HIGH_F, MONTH_NAMES, monthShort, temperatureRange, unitPosition } from "@/lib/charts";

const PLOT_H = 196; // px, the temperature area
const PAD = 18; // px kept clear above and below the scale, for the warmest and coldest labels
const RAIN_H = 36; // px, tallest rain bar
const RAIN_MAX = 8; // rainy days in a month that fill RAIN_H

/**
 * A year of weather: one bar per month from the average low to the average high, over a
 * pale band where highs are comfortable, with that month's rainy days underneath.
 * `months` = 12 × [high °F, low °F, rainy days]. Pass `range` to share one scale
 * between several charts (Compare). A screen-reader table carries every number.
 */
export default function YearOfWeather({ months, color = "#4797c2", name, range }) {
  const [hover, setHover] = useState(null);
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
  const tip = hover != null ? months[hover] : null;

  return (
    <figure className="m-0">
      <div className="flex">
        {/* Temperature axis */}
        <div aria-hidden="true" className="relative w-9 shrink-0" style={{ height: PLOT_H }}>
          {ticks.map((t) => (
            <span key={t} className="absolute right-2 -translate-y-1/2 text-[11px] tabular-nums text-slate-500" style={{ top: y(t) }}>
              {t}°
            </span>
          ))}
        </div>

        <div className="relative min-w-0 flex-1" aria-hidden="true">
          <div className="relative" style={{ height: PLOT_H }}>
            <div className="absolute inset-x-0 rounded-md bg-sky-wash/70" style={{ top: bandTop, height: bandBottom - bandTop }} />
            {ticks.map((t) => (
              <div key={t} className="absolute inset-x-0 h-px bg-line/70" style={{ top: y(t) }} />
            ))}
            <div className="absolute inset-0 grid grid-cols-12">
              {months.map(([high, low], i) => (
                <div
                  key={i}
                  className="relative"
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover((cur) => (cur === i ? null : cur))}
                >
                  <div
                    className="absolute left-1/2 w-2.5 -translate-x-1/2 rounded-full ring-2 ring-white transition-shadow sm:w-3.5"
                    style={{
                      top: y(high),
                      height: Math.max(y(low) - y(high), 4),
                      backgroundColor: color,
                      boxShadow: hover === i ? `0 0 0 5px ${color}33` : undefined,
                    }}
                  />
                  {i === warmest && (
                    <span className="absolute left-1/2 -translate-x-1/2 text-xs font-semibold tabular-nums text-ink" style={{ top: y(high) - 20 }}>
                      {high}°
                    </span>
                  )}
                  {i === coldest && (
                    <span className="absolute left-1/2 -translate-x-1/2 text-xs font-semibold tabular-nums text-ink" style={{ top: y(low) + 4 }}>
                      {low}°
                    </span>
                  )}
                </div>
              ))}
            </div>
            {tip && (
              <div
                className="pointer-events-none absolute z-10 w-44 rounded-lg bg-ink px-3 py-2 text-xs leading-relaxed text-white shadow-lg"
                style={{
                  top: Math.max(y(tip[0]) - 8, 0),
                  left: hover < 8 ? `calc(${((hover + 1) / 12) * 100}% + 4px)` : undefined,
                  right: hover >= 8 ? `calc(${((12 - hover) / 12) * 100}% + 4px)` : undefined,
                }}
              >
                <p className="font-semibold">{MONTH_NAMES[hover]}{name ? ` in ${name}` : ""}</p>
                <p>High {tip[0]}°F, low {tip[1]}°F</p>
                <p>{tip[2]} rainy days</p>
              </div>
            )}
          </div>

          {/* Months */}
          <div className="mt-1.5 grid grid-cols-12 text-center text-[11px] text-slate-500">
            {months.map((_, i) => (
              <span key={i}>
                <span className="sm:hidden">{MONTH_NAMES[i][0]}</span>
                <span className="hidden sm:inline">{monthShort(i)}</span>
              </span>
            ))}
          </div>

          {/* Rainy days */}
          <div className="mt-2 grid grid-cols-12 items-end border-b border-line" style={{ height: RAIN_H }}>
            {months.map(([, , rain], i) => (
              <div key={i} className="flex justify-center">
                <div
                  className="w-2.5 rounded-t-sm sm:w-3.5"
                  style={{
                    height: rain > 0 ? Math.max((Math.min(rain, RAIN_MAX) / RAIN_MAX) * RAIN_H, 2) : 0,
                    backgroundColor: `${color}66`,
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
      <figcaption aria-hidden="true" className="mt-2 flex flex-wrap gap-x-5 gap-y-1 pl-9 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-1.5 rounded-full" style={{ backgroundColor: color }} />
          Average low to high
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-4 rounded-sm bg-sky-wash" />
          Comfortable highs, {COMFORT_HIGH_F[0]}–{COMFORT_HIGH_F[1]}°F
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-1.5 rounded-t-sm" style={{ backgroundColor: `${color}66` }} />
          Rainy days
        </span>
      </figcaption>

      <table className="sr-only">
        <caption>Typical weather by month{name ? ` in ${name}` : ""}</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">Average high</th>
            <th scope="col">Average low</th>
            <th scope="col">Rainy days</th>
          </tr>
        </thead>
        <tbody>
          {months.map(([high, low, rain], i) => (
            <tr key={i}>
              <th scope="row">{MONTH_NAMES[i]}</th>
              <td>{high}°F</td>
              <td>{low}°F</td>
              <td>{rain}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
