/**
 * After a deploy, a tab opened earlier still asks for the old hashed chunks, which
 * no longer exist. Browsers word that failure differently; reloading once picks up
 * the new build.
 */
const STALE_CHUNK = /dynamically imported module|Importing a module script failed|Unable to preload CSS|valid JavaScript MIME type/i;
const KEY = "ci:staleChunkReloadAt";
const MIN_GAP_MS = 10_000;

/** True when `err` looks like a chunk from an older build failing to load. */
export function isStaleChunkError(err) {
  return STALE_CHUNK.test(String(err?.message ?? err ?? ""));
}

/**
 * Reloads the page unless it already did so in the last 10 seconds (so a chunk
 * that's truly broken can't cause a reload loop). Returns true if it reloaded.
 */
export function reloadOnceForStaleChunk({ storage = globalThis.sessionStorage, location = globalThis.location, now = Date.now() } = {}) {
  try {
    const last = Number(storage?.getItem(KEY) || 0);
    if (now - last < MIN_GAP_MS) return false;
    storage?.setItem(KEY, String(now));
  } catch {
    // Storage blocked: still reload; the browser's own cache keeps this from looping fast.
  }
  location?.reload();
  return true;
}
