import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { adminApi, changedFields, errorText, sourceLabel } from "@/lib/admin";
import { fetchAllCities, prettyCityFromSlug } from "@/lib/cities";
import { fmtDateTime, timeAgo } from "@/lib/datetime";
import { useApiResource } from "@/hooks/useApiResource";
import ErrorMessage from "@/components/ui/ErrorMessage.jsx";
import { Panel } from "./AdminParts";
import { selectClass } from "./adminStyles";
import { cn } from "@/utils/utils";

const SHOW_FIRST = 40;

function When({ iso }) {
  return (
    <span className="tabular-nums text-slate-500" title={fmtDateTime(iso)}>
      {timeAgo(iso)}
    </span>
  );
}

/** "Safety score 8.8 → 5.6 · Crime per 100K 301.32 → 1,092.36" */
function ChangeText({ prev, next }) {
  const fields = changedFields(prev, next);
  if (!fields.length) return <span className="text-slate-500">no change</span>;
  return fields.map((f, i) => (
    <span key={f.label}>
      {i > 0 ? " · " : ""}
      <span className="text-slate-500">{f.label}</span> {f.before} → <span className="font-medium text-ink">{f.after}</span>
    </span>
  ));
}

function Run({ run }) {
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const shown = all ? run.changes : run.changes.slice(0, SHOW_FIRST);
  return (
    <li className="py-3">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-baseline gap-3 text-left" aria-expanded={open}>
        <ChevronDown className={cn("h-4 w-4 shrink-0 self-center text-slate-500 transition-transform", open ? "" : "-rotate-90")} />
        <span className="font-medium text-ink">{sourceLabel(run.source)}</span>
        <span className="text-sm text-slate-500">
          {run.cityCount} {run.cityCount === 1 ? "city" : "cities"} changed
        </span>
        <span className="ml-auto text-sm">
          <When iso={run.at} />
        </span>
      </button>
      {open ? (
        <div className="mt-3 overflow-x-auto pl-7">
          <table className="w-full text-sm">
            <tbody className="divide-y divide-line/70">
              {shown.map((c, i) => (
                <tr key={`${c.cityId}-${c.kind}-${i}`}>
                  <td className="whitespace-nowrap py-1.5 pr-4">
                    <Link to={`/cities/${c.cityId}`} className="text-ink underline-offset-4 hover:underline">
                      {prettyCityFromSlug(c.cityId)}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap py-1.5 pr-4 text-slate-500">{sourceLabel(c.kind)}</td>
                  <td className="py-1.5">
                    <ChangeText prev={c.prev} next={c.next} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!all && run.changes.length > SHOW_FIRST ? (
            <button type="button" onClick={() => setAll(true)} className="mt-2 text-sm text-sky-deep hover:underline">
              Show all {run.changes.length}
            </button>
          ) : null}
          {run.truncated ? <p className="mt-2 text-xs text-slate-500">This run changed more than could be stored; the first {run.changes.length} are shown.</p> : null}
        </div>
      ) : null}
    </li>
  );
}

function RecentRuns() {
  const { data: runs, loading, error } = useApiResource(adminApi.dataRuns, [], { initial: [] });
  return (
    <Panel title="Recent data updates" note="Each sync or recompute, newest first, with what it changed. The last 20 are kept.">
      {error ? <ErrorMessage message={errorText(error)} /> : null}
      {loading ? <p className="text-sm text-slate-500">Loading…</p> : null}
      {!loading && !error && runs.length === 0 ? (
        <p className="text-sm text-slate-500">No updates recorded yet. They appear after the next data sync.</p>
      ) : null}
      <ul className="divide-y divide-line/70">
        {runs.map((run) => (
          <Run key={run.id} run={run} />
        ))}
      </ul>
    </Panel>
  );
}

function Section({ title, empty, children }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {children ?? <p className="mt-1 text-sm text-slate-500">{empty}</p>}
    </div>
  );
}

function CityHistory() {
  const [cities, setCities] = useState([]);
  const [slug, setSlug] = useState("");
  useEffect(() => {
    fetchAllCities().then(setCities, () => setCities([]));
  }, []);
  const { data: h, loading, error } = useApiResource(() => adminApi.cityHistory(slug), [slug], { enabled: Boolean(slug) });

  const changeList = (items) =>
    items?.length ? (
      <ul className="mt-1 space-y-1 text-sm">
        {items.map((m, i) => (
          <li key={i} className="flex gap-3">
            <span className="w-24 shrink-0">
              <When iso={m.syncedAt} />
            </span>
            <span className="w-24 shrink-0 text-slate-500">{sourceLabel(m.pipeline)}</span>
            <span>
              <ChangeText prev={m.prevValues} next={m.newValues} />
            </span>
          </li>
        ))}
      </ul>
    ) : null;

  return (
    <Panel title="City history" note="One city's last few changes, and the previous things to do and AI summary.">
      <select value={slug} onChange={(e) => setSlug(e.target.value)} className={selectClass} aria-label="City">
        <option value="">Pick a city…</option>
        {cities.map((c) => (
          <option key={c.slug} value={c.slug}>
            {c.name}
          </option>
        ))}
      </select>
      {error ? <ErrorMessage message={errorText(error)} className="mt-4" /> : null}
      {loading ? <p className="mt-4 text-sm text-slate-500">Loading…</p> : null}
      {h && !loading ? (
        <div className="mt-5 space-y-5">
          <Section title="Census, FBI and air quality" empty="No changes recorded yet.">
            {changeList(h.metrics)}
          </Section>
          <Section title="Livability" empty="No changes recorded yet.">
            {changeList(h.livability)}
          </Section>
          <Section title="Things to do" empty="Not synced yet.">
            {h.attractions ? (
              <p className="mt-1 text-sm text-slate-600">
                {h.attractions.now.places} places, synced <When iso={h.attractions.now.syncedAt} />
                {h.attractions.previous ? (
                  <>
                    {" "}· before that: {h.attractions.previous.places} places, <When iso={h.attractions.previous.syncedAt} />
                  </>
                ) : null}
              </p>
            ) : null}
          </Section>
          <Section title="AI summary" empty="None written yet.">
            {h.summary ? (
              <div className="mt-1 space-y-3 text-sm">
                <p className="text-slate-700">
                  <span className="mr-2 text-xs text-slate-500">
                    Now · <When iso={h.summary.now.generatedAt} />
                  </span>
                  {h.summary.now.text}
                </p>
                {h.summary.previous ? (
                  <p className="text-slate-500">
                    <span className="mr-2 text-xs text-slate-500">
                      Before · <When iso={h.summary.previous.generatedAt} />
                    </span>
                    {h.summary.previous.text}
                  </p>
                ) : null}
              </div>
            ) : null}
          </Section>
        </div>
      ) : null}
    </Panel>
  );
}

/** Admin "History" tab: what the data syncs changed, overall and per city. */
export default function AdminHistory() {
  return (
    <div className="space-y-6">
      <RecentRuns />
      <CityHistory />
    </div>
  );
}
