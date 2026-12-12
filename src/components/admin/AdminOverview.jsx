import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { adminApi, errorText, fmtUsd, timeAgo } from "@/lib/admin";
import { fmtDateTime } from "@/lib/datetime";
import { Loading } from "@/components/ui/Loading.jsx";
import ErrorMessage from "@/components/ui/ErrorMessage.jsx";
import { DayBars, Panel, RowButton, Stat } from "./AdminParts";
import AiSwitches from "./AdminAiSwitches";

const FEEDBACK_KIND = { bug: "Broken", data: "Wrong data", idea: "Idea", other: "Other" };
const FEEDBACK_IMPACT = { minor: "Minor", annoying: "Annoying", blocking: "Stops them" };

const ACTION_LABELS = {
  "review.hide": "Hid a review",
  "review.unhide": "Restored a review",
  "review.delete": "Deleted a review",
  "data.livability": "Rescored every city",
  "data.resync.census": "Re-synced Census data",
  "data.resync.fbi": "Re-synced FBI data",
  "user.quota_reset": "Reset an Ask quota",
  "user.suspend": "Suspended a user",
  "user.unsuspend": "Unsuspended a user",
  "settings.ai": "Changed the AI switches",
};

/** Over this, a data source is worth a look. */
const STALE_DAYS = 120;
const isStale = (iso) => Number.isFinite(Date.parse(iso ?? "")) && Date.now() - Date.parse(iso) > STALE_DAYS * 864e5;

export default function AdminOverview() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  // State changes only once the request settles, so the effect can call it on open.
  function fetchOverview() {
    return adminApi
      .overview()
      .then(
        (next) => {
          setData(next);
          setError("");
        },
        (err) => setError(errorText(err, "Couldn't load the overview.")),
      )
      .finally(() => setLoading(false));
  }
  useEffect(() => {
    fetchOverview();
  }, []);

  function refresh() {
    setLoading(true);
    fetchOverview();
  }

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorMessage message={error} />;
  if (!data) return null;

  const { totals, perDay, aiSpend, freshness, recentErrors, recentClientErrors = [], recentActions, recentFeedback = [] } = data;

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <RowButton onClick={refresh} disabled={loading} className="inline-flex items-center gap-1.5">
          <RefreshCw className={loading ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
          Refresh
        </RowButton>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Users" value={totals.users.toLocaleString()} />
        <Stat
          label="Reviews"
          value={totals.reviews.toLocaleString()}
          hint={
            [totals.reports ? `${totals.reports} open ${totals.reports === 1 ? "report" : "reports"}` : null,
              totals.hiddenReviews ? `${totals.hiddenReviews} hidden` : null]
              .filter(Boolean)
              .join(" · ") || null
          }
        />
        <Stat label="Ask questions" value={totals.asks.toLocaleString()} />
        <Stat
          label={`AI spend, last ${aiSpend.days} days`}
          value={fmtUsd(aiSpend.costUsd)}
          hint={
            aiSpend.trackedSince
              ? `${fmtUsd(aiSpend.todayUsd)} today · tracked since ${aiSpend.trackedSince}`
              : "Tracking starts with the next AI call"
          }
        />
      </div>

      <AiSwitches />

      <Panel title="Activity" note="Per day, last two weeks (UTC).">
        <div className="grid gap-6 md:grid-cols-3">
          <DayBars label="New users" days={perDay.users} />
          <DayBars label="Reviews" days={perDay.reviews} />
          <DayBars label="Ask questions" days={perDay.asks} />
        </div>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Data freshness" note="When each source last updated our cities.">
          <ul className="divide-y divide-line/70 text-sm">
            <li className="flex items-baseline justify-between gap-4 py-2.5">
              <span className="text-slate-700">Livability ranges</span>
              <span className="text-slate-500">{timeAgo(freshness.livabilityNorms) || "never"}</span>
            </li>
            {freshness.sources.map((s) => (
              <li key={s.key} className="flex items-baseline justify-between gap-4 py-2.5">
                <span className="text-slate-700">
                  {s.label}
                  <span className="block text-xs text-slate-500">{s.cities} cities</span>
                </span>
                <span className={isStale(s.oldest) ? "text-right text-amber-700" : "text-right text-slate-500"}>
                  {s.newest ? timeAgo(s.newest) : "never"}
                  {s.oldest && s.oldest !== s.newest && timeAgo(s.oldest) !== timeAgo(s.newest) && (
                    <span className="block text-xs">oldest {timeAgo(s.oldest)}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="AI usage" note={`Last ${aiSpend.days} days. Estimated from list prices.`}>
          {aiSpend.calls ? (
            <dl className="grid grid-cols-2 gap-y-3 text-sm">
              <dt className="text-slate-500">Model calls</dt>
              <dd className="text-right tabular-nums text-ink">{aiSpend.calls.toLocaleString()}</dd>
              <dt className="text-slate-500">Tokens in / out</dt>
              <dd className="text-right tabular-nums text-ink">
                {aiSpend.inputTokens.toLocaleString()} / {aiSpend.outputTokens.toLocaleString()}
              </dd>
              {Object.entries(aiSpend.byFeature).map(([feature, v]) => (
                <div key={feature} className="contents">
                  <dt className="capitalize text-slate-500">{feature === "ask" ? "Ask" : feature === "summary" ? "City summaries" : feature}</dt>
                  <dd className="text-right tabular-nums text-ink">
                    {v.calls.toLocaleString()} calls · {fmtUsd(v.costUsd)}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-sm text-slate-500">No AI calls recorded yet.</p>
          )}
        </Panel>
      </div>

      <Panel title="Feedback" note="The last 20 messages from “Send feedback”.">
        {recentFeedback.length ? (
          <ul className="divide-y divide-line/70 text-sm">
            {recentFeedback.map((f) => (
              <li key={f.id} className="py-2.5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-xs text-slate-500">
                    {f.page || "unknown page"}
                    {f.signedIn ? " · signed in" : ""}
                    {f.contact ? ` · reply to ${f.contact}` : ""}
                  </span>
                  <span className="shrink-0 text-xs text-slate-500" title={fmtDateTime(f.at)}>
                    {timeAgo(f.at)}
                  </span>
                </div>
                <p className="mt-0.5 whitespace-pre-line text-slate-700">{f.message}</p>
                {(f.kind || f.impact) && (
                  <p className="mt-1 flex flex-wrap gap-1.5 text-[11px]">
                    {f.kind && <span className="rounded-full bg-canvas px-2 py-0.5 text-slate-600">{FEEDBACK_KIND[f.kind] || f.kind}</span>}
                    {f.impact && (
                      <span className={f.impact === "blocking" ? "rounded-full bg-rose-50 px-2 py-0.5 text-rose-700" : "rounded-full bg-canvas px-2 py-0.5 text-slate-600"}>
                        {FEEDBACK_IMPACT[f.impact] || f.impact}
                      </span>
                    )}
                  </p>
                )}
                {f.steps && <p className="mt-1 whitespace-pre-line text-xs text-slate-600">Doing / expected: {f.steps}</p>}
                {f.device && (
                  <p className="mt-1 truncate font-mono text-[11px] text-slate-500" title={f.device.browser || ""}>
                    {[f.device.viewport, f.device.browser].filter(Boolean).join(" · ")}
                  </p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">No feedback yet.</p>
        )}
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Recent server errors" note="The last 20 (5xx only).">
          {recentErrors.length ? (
            <ul className="divide-y divide-line/70 text-sm">
              {recentErrors.map((e) => (
                <li key={e.id} className="py-2.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate font-medium text-ink">
                      {e.status} {e.method} {e.path}
                    </span>
                    <span className="shrink-0 text-xs text-slate-500" title={fmtDateTime(e.at)}>
                      {timeAgo(e.at)}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-slate-500">
                    {e.code}: {e.message}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">No server errors recorded.</p>
          )}
        </Panel>

        <Panel title="Recent browser errors" note="Crashes in visitors' browsers, the last 20.">
          {recentClientErrors.length ? (
            <ul className="divide-y divide-line/70 text-sm">
              {recentClientErrors.map((e) => (
                <li key={e.id} className="py-2.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate font-medium text-ink">{e.page || "/"}</span>
                    <span className="shrink-0 text-xs text-slate-500" title={fmtDateTime(e.at)}>
                      {timeAgo(e.at)}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-slate-500">{e.message}</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {e.source} · build {e.build}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">No browser errors recorded.</p>
          )}
        </Panel>

        <Panel title="Recent admin actions">
          {recentActions.length ? (
            <ul className="divide-y divide-line/70 text-sm">
              {recentActions.map((a) => (
                <li key={a.id} className="flex items-baseline justify-between gap-3 py-2.5">
                  <span className="text-slate-700">
                    {ACTION_LABELS[a.action] || a.action}
                    {a.details?.cityId && <span className="text-slate-500"> · {a.details.cityId}</span>}
                    {a.action.startsWith("data.resync") && <span className="text-slate-500"> · {a.target}</span>}
                  </span>
                  <span className="shrink-0 text-xs text-slate-500" title={fmtDateTime(a.at)}>
                    {timeAgo(a.at)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">Nothing yet.</p>
          )}
        </Panel>
      </div>
    </div>
  );
}
