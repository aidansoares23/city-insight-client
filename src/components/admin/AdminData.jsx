import { useEffect, useState } from "react";
import { adminApi, describeChange, errorText } from "@/lib/admin";
import { fetchAllCities, prettyCityFromSlug } from "@/lib/cities";
import { Button } from "@/components/ui/Button.jsx";
import { Notice, Panel } from "./AdminParts";
import { selectClass } from "./adminStyles";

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

const SOURCES = [
  { key: "census", label: "Census", note: "population, rent, income" },
  { key: "fbi", label: "FBI", note: "crime → safety score" },
];

function ResyncTool() {
  const [cities, setCities] = useState([]);
  const [cityId, setCityId] = useState("");
  const [source, setSource] = useState("census");
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState({ kind: "ok", text: "" });

  useEffect(() => {
    fetchAllCities()
      .then((list) => setCities([...list].sort((a, b) => String(a.name).localeCompare(String(b.name)))))
      .catch(() => {});
  }, []);

  // A preview belongs to one city + source.
  useEffect(() => {
    setPreview(null);
    setNotice({ kind: "ok", text: "" });
  }, [cityId, source]);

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
    <Panel title="Re-sync a city" note="Fetch one city again from its public source. Preview first; nothing is saved until you apply.">
      <div className="flex flex-wrap items-center gap-3">
        <label>
          <span className="sr-only">City</span>
          <select value={cityId} onChange={(e) => setCityId(e.target.value)} className={selectClass}>
            <option value="">Choose a city</option>
            {cities.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <div role="radiogroup" aria-label="Source" className="inline-flex rounded-full border border-line p-1">
          {SOURCES.map((s) => (
            <button
              key={s.key}
              type="button"
              role="radio"
              aria-checked={source === s.key}
              title={s.note}
              onClick={() => setSource(s.key)}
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
            <p className="text-amber-700">
              {source === "fbi" ? "No FBI agency or recent crime data matched this city." : "This city wasn't found in the Census data."}
            </p>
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

export default function AdminData() {
  return (
    <div className="max-w-3xl space-y-6">
      <ResyncTool />
      <LivabilityTool />
    </div>
  );
}
