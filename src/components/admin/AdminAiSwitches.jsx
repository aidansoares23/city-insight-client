import { useEffect, useState } from "react";
import { adminApi, errorText } from "@/lib/admin";
import { updateAiStatus } from "@/state/aiStatus";
import { cn } from "@/utils/utils";
import { Notice, Panel } from "./AdminParts";

const SWITCHES = [
  { key: "ask", label: "Ask", note: "The chat. Off: past chats stay readable, new questions are refused." },
  {
    key: "summaries",
    label: "City summaries",
    note: "Writing new ones. Off: saved summaries still show; cities without one show none.",
  },
];

/** An on/off switch. */
function Toggle({ checked, disabled, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "bg-sky-deep" : "bg-line",
      )}
    >
      <span
        className={cn(
          "inline-block h-5 w-5 rounded-full bg-white shadow transition-transform",
          checked ? "translate-x-5" : "translate-x-0.5",
        )}
      />
    </button>
  );
}

/** Admin switches for Ask and city summaries. */
export default function AdminAiSwitches() {
  const [settings, setSettings] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    adminApi
      .aiSettings()
      .then(setSettings)
      .catch((err) => setError(errorText(err, "Couldn't load the AI switches.")));
  }, []);

  async function change(key, value) {
    setBusy(key);
    setError("");
    try {
      const next = await adminApi.setAiSettings({ [key]: value });
      setSettings(next);
      updateAiStatus({ ask: next.ask, summaries: next.summaries });
    } catch (err) {
      setError(errorText(err, "Couldn't change that switch."));
    } finally {
      setBusy(null);
    }
  }

  const locked = settings && !settings.envEnabled;

  return (
    <Panel
      title="AI features"
      note={
        locked
          ? "AI_ENABLED=false on the server turns both off, whatever these say."
          : "Takes effect at once here, and within 5 minutes everywhere."
      }
    >
      {settings ? (
        <ul className="divide-y divide-line/70">
          {SWITCHES.map(({ key, label, note }) => (
            <li key={key} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
              <div>
                <div className="text-sm font-medium text-ink">{label}</div>
                <div className="text-sm text-slate-500">{note}</div>
              </div>
              <Toggle
                label={label}
                checked={settings.saved[key]}
                disabled={busy != null}
                onChange={(value) => change(key, value)}
              />
            </li>
          ))}
        </ul>
      ) : (
        !error && <p className="text-sm text-slate-500">Loading…</p>
      )}
      <Notice kind="error">{error}</Notice>
    </Panel>
  );
}
