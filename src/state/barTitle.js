import { useSyncExternalStore } from "react";

/**
 * What the page wants named in the top bar, e.g. "Davis, CA", or null for nothing.
 * Set by <BarTitle> while the page's own heading is scrolled out of view.
 */
let title = null;
const listeners = new Set();

export function setBarTitle(next) {
  if (next === title) return;
  title = next;
  listeners.forEach((fn) => fn());
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const useBarTitle = () => useSyncExternalStore(subscribe, () => title);
