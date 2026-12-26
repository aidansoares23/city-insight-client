import { tagLabel } from "@/lib/reviewPrompts";
import { cityTraits } from "@/lib/traits";

const MAX_CHIPS = 5;
const MAX_LOCAL = 3;
const MAX_PICKED = 2;

const key = (label) => label.trim().toLowerCase();

/**
 * The short row of chips under a city's name: what the city is like at a glance.
 *
 * In order: highlights picked by hand (things data can't know, like "College town"),
 * tags at least two reviewers agreed on (with how many), then the measured traits
 * (weather, walkability, coast) to fill the row. Same words are shown once: a picked
 * highlight that locals also tagged takes the locals' count. At most five chips.
 *
 * @param {{ highlights?: string[], topTags?: { tag: string, count: number }[], metrics?: object }} input
 * @returns {{ label: string, count: number|null, source: "picked"|"locals"|"measured" }[]}
 */
export function cityChips({ highlights = [], topTags = [], metrics = null } = {}) {
  const chips = [];
  const seen = new Map();
  const add = (chip) => {
    const k = key(chip.label);
    if (seen.has(k)) return false;
    seen.set(k, chip);
    chips.push(chip);
    return true;
  };

  for (const label of highlights.filter((h) => typeof h === "string" && h.trim()).slice(0, MAX_PICKED)) {
    add({ label: label.trim(), count: null, source: "picked" });
  }

  let local = 0;
  for (const { tag, count } of topTags) {
    const label = tagLabel(tag);
    if (!label) continue;
    const picked = seen.get(key(label));
    if (picked) {
      picked.count = count;
      continue;
    }
    if (local >= MAX_LOCAL) continue;
    if (add({ label, count, source: "locals" })) local++;
  }

  for (const trait of cityTraits(metrics)) add({ label: trait.headline, count: null, source: "measured" });

  return chips.slice(0, MAX_CHIPS);
}
