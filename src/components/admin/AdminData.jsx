import { useEffect, useState } from "react";
import { adminApi, describeChange, errorText } from "@/lib/admin";
import { fetchAllCities, prettyCityFromSlug } from "@/lib/cities";
import { Button } from "@/components/ui/Button.jsx";
import { Notice, Panel } from "./AdminParts";
import { selectClass } from "./adminStyles";
import { useAiStatus } from "@/hooks/useAiStatus";

function LivabilityTool() {
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState({ kind: "ok", text: "" });

  async function run(dryRun) {
    setBusy(dryRun ? "preview" : "apply");
    setNotice({ kind: "ok", text: "" });
    try {
      const result = await adminApi.livability(dryRun);
      if (dryRun) setPreview(result);
      else {
        setPreview(null);
        setNotice({ kind: "ok", text: `Done. Rescored ${result.cities} cities.` });
      }
    } catch (err) {
      setNotice({ kind: "error", text: errorText(err) });
    } finally {
      setBusy("");
    }
  }

  return (
    <Panel
      title="Recompute livability"
      note="Rebuilds the ranges from today's data and rescores every city. The server also does this daily after new reviews."
    >
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => run(true)} disabled={!!busy}>
          {busy === "preview" ? "Checking…" : "Preview"}
        </Button>
        <Button size="sm" onClick={() => run(false)} disabled={!!busy || !preview?.changed}>
          {busy === "apply" ? "Applying…" : "Apply"}
        </Button>
      </div>
      {preview && (
        <div className="mt-4 text-sm">
          <p className="text-slate-700">
            {preview.changed
              ? `${preview.changed} of ${preview.cities} cities would change.`
              : `All ${preview.cities} scores are already current. Nothing to apply.`}
          </p>
          {preview.changed > 0 && (
            <ul className="mt-2 max-h-64 divide-y divide-line/70 overflow-y-auto">
              {preview.changes.map((c) => (
                <li key={c.cityId} className="flex justify-between py-1.5 tabular-nums">
                  <span className="text-slate-700">{prettyCityFromSlug(c.cityId)}</span>
                  <span className="text-slate-500">
                    {c.before ?? "—"} → <span className="font-medium text-ink">{c.after ?? "—"}</span>
                    {c.delta != null && ` (${c.delta > 0 ? "+" : ""}${c.delta})`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <Notice kind={notice.kind}>{notice.text}</Notice>
    </Panel>
  );
}

function ReloadTool() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ kind: "ok", text: "" });

  async function run() {
    setBusy(true);
    setNotice({ kind: "ok", text: "" });
    try {
      await adminApi.reload();
      setNotice({ kind: "ok", text: "Done. The next visit to each page loads fresh data." });
    } catch (err) {
      setNotice({ kind: "error", text: errorText(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title="Reload data"
      note="After a data run from the command line, the server keeps showing its saved copy for up to 6 hours. This drops it. Pages can still take up to an hour to update while the CDN copy expires."
    >
      <Button size="sm" variant="secondary" onClick={run} disabled={busy}>
        {busy ? "Reloading…" : "Reload"}
      </Button>
      <Notice kind={notice.kind}>{notice.text}</Notice>
    </Panel>
  );
}

const SOURCES = [
  { key: "census", label: "Census", note: "population, rent, income" },
  { key: "fbi", label: "FBI", note: "crime → safety score" },
  { key: "air", label: "Air", note: "OpenAQ PM2.5 → AQI" },
];

const NOT_FOUND = {
  census: "This city wasn't found in the Census data.",
  fbi: "No FBI agency or recent crime data matched this city.",
  air: "No OpenAQ sensors with a full recent year of data near this city.",
};

/** Every city, A to Z, for the pickers below. */
function useCityOptions() {
  const [cities, setCities] = useState([]);
  useEffect(() => {
    fetchAllCities()
      .then((list) => setCities([...list].sort((a, b) => String(a.name).localeCompare(String(b.name)))))
      .catch(() => {});
  }, []);
  return cities;
}

function CitySelect({ cities, value, onChange }) {
  return (
    <label>
      <span className="sr-only">City</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={selectClass}>
        <option value="">Choose a city</option>
        {cities.map((c) => (
          <option key={c.slug} value={c.slug}>
            {c.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function ResyncTool({ cities }) {
  const [cityId, setCityId] = useState("");
  const [source, setSource] = useState("census");
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState({ kind: "ok", text: "" });

  // A preview belongs to one city + source, so changing either clears it.
  const clearing = (set) => (value) => {
    set(value);
    setPreview(null);
    setNotice({ kind: "ok", text: "" });
  };

  async function run(dryRun) {
    setBusy(dryRun ? "preview" : "apply");
    setNotice({ kind: "ok", text: "" });
    try {
      const result = await adminApi.resync({ source, cityId, dryRun });
      if (dryRun) setPreview(result);
      else {
        setPreview(null);
        const n = result.changes.length;
        setNotice({
          kind: "ok",
          text: `Saved ${n} change${n === 1 ? "" : "s"}. Livability ${result.livability.before ?? "—"} → ${result.livability.after ?? "—"}.`,
        });
      }
    } catch (err) {
      setNotice({ kind: "error", text: errorText(err) });
    } finally {
      setBusy("");
    }
  }

  const canApply = preview?.found && preview.changes.length > 0;

  return (
    <Panel title="Re-sync a city" note="Fetch one city again from a public source. Preview first; nothing is saved until you apply.">
      <div className="flex flex-wrap items-center gap-3">
        <CitySelect cities={cities} value={cityId} onChange={clearing(setCityId)} />
        <div role="radiogroup" aria-label="Source" className="inline-flex rounded-full border border-line p-1">
          {SOURCES.map((s) => (
            <button
              key={s.key}
              type="button"
              role="radio"
              aria-checked={source === s.key}
              title={s.note}
              onClick={() => clearing(setSource)(s.key)}
              className={
                source === s.key
                  ? "rounded-full bg-ink px-3 py-1 text-sm text-white"
                  : "rounded-full px-3 py-1 text-sm text-slate-600 hover:text-ink"
              }
            >
              {s.label}
            </button>
          ))}
        </div>
        <Button size="sm" variant="secondary" onClick={() => run(true)} disabled={!cityId || !!busy}>
          {busy === "preview" ? "Fetching…" : "Preview"}
        </Button>
        <Button size="sm" onClick={() => run(false)} disabled={!canApply || !!busy}>
          {busy === "apply" ? "Saving…" : "Apply"}
        </Button>
      </div>
      <p className="mt-2 text-xs text-slate-500">{SOURCES.find((s) => s.key === source)?.note}</p>

      {preview && (
        <div className="mt-4 text-sm">
          {!preview.found ? (
            <p className="text-amber-700">{NOT_FOUND[source]}</p>
          ) : preview.changes.length === 0 ? (
            <p className="text-slate-700">Already up to date. Nothing would change.</p>
          ) : (
            <>
              <table className="w-full max-w-md">
                <tbody className="divide-y divide-line/70 tabular-nums">
                  {preview.changes.map((c) => {
                    const d = describeChange(c);
                    return (
                      <tr key={c.field}>
                        <td className="py-1.5 text-slate-600">{d.label}</td>
                        <td className="py-1.5 text-right text-slate-500">{d.before}</td>
                        <td className="py-1.5 text-right font-medium text-ink">→ {d.after}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="mt-2 text-slate-500">
                Livability would go {preview.livability.before ?? "—"} → {preview.livability.after ?? "—"}.
              </p>
            </>
          )}
        </div>
      )}
      <Notice kind={notice.kind}>{notice.text}</Notice>
    </Panel>
  );
}

/** One button per city that runs straight away (no preview), with a busy state and a result. */
function useCityAction(action) {
  const [cityId, setCityIdRaw] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  function setCityId(id) {
    setCityIdRaw(id);
    setResult(null);
    setError("");
  }

  async function run() {
    setBusy(true);
    setResult(null);
    setError("");
    try {
      setResult(await action(cityId));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return { cityId, setCityId, busy, result, error, run };
}

function SummaryTool({ cities }) {
  const { cityId, setCityId, busy, result, error, run } = useCityAction(adminApi.summary);
  const { summaries } = useAiStatus();
  return (
    <Panel
      title="Rewrite AI summary"
      note={
        summaries
          ? "Writes a fresh snapshot for one city from its current data and reviews, and replaces the old one. One model call, a fraction of a cent."
          : "City summaries are switched off. Turn them on in Overview to rewrite one."
      }
    >
      <div className="flex flex-wrap items-center gap-3">
        <CitySelect cities={cities} value={cityId} onChange={setCityId} />
        <Button size="sm" onClick={run} disabled={!cityId || busy || !summaries}>
          {busy ? "Writing…" : "Rewrite"}
        </Button>
      </div>
      {result && (
        <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Before</p>
            <p className="mt-1 leading-relaxed text-slate-500">{result.before || "No summary yet."}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Now</p>
            <p className="mt-1 leading-relaxed text-ink">{result.after}</p>
          </div>
        </div>
      )}
      <Notice kind="error">{error}</Notice>
    </Panel>
  );
}

const CATEGORY_LABELS = { attractions: "Attractions", restaurants: "Restaurants", outdoors: "Outdoors", nightlife: "Nightlife" };

function AttractionsTool({ cities }) {
  const { cityId, setCityId, busy, result, error, run } = useCityAction(adminApi.attractions);
  return (
    <Panel
      title="Refresh things to do"
      note="Fetches one city's places from OpenStreetMap again and saves them. Often takes 30 to 60 seconds."
    >
      <div className="flex flex-wrap items-center gap-3">
        <CitySelect cities={cities} value={cityId} onChange={setCityId} />
        <Button size="sm" onClick={run} disabled={!cityId || busy}>
          {busy ? "Fetching…" : "Refresh"}
        </Button>
      </div>
      {result && (
        <table className="mt-4 w-full max-w-xs text-sm">
          <tbody className="divide-y divide-line/70 tabular-nums">
            {Object.keys(result.after || {}).map((key) => (
              <tr key={key}>
                <td className="py-1.5 text-slate-600">{CATEGORY_LABELS[key] || key}</td>
                <td className="py-1.5 text-right text-slate-500">{result.before?.[key] ?? "—"}</td>
                <td className="py-1.5 text-right font-medium text-ink">→ {result.after[key]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Notice kind="error">{error}</Notice>
    </Panel>
  );
}

export default function AdminData() {
  const cities = useCityOptions();
  return (
    <div className="max-w-3xl space-y-6">
      <ResyncTool cities={cities} />
      <SummaryTool cities={cities} />
      <AttractionsTool cities={cities} />
      <LivabilityTool />
      <ReloadTool />
    </div>
  );
}
