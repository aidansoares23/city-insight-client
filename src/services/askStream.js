import { serverWake } from "@/services/api";
import { getDevUser } from "@/lib/devUser";

/**
 * Splits a stream of text chunks into lines of JSON (NDJSON) and calls `onLine`
 * with each parsed object. Chunks can end mid-line, so the tail is kept until
 * the next chunk (or `flush`). Lines that aren't valid JSON are skipped.
 */
export function createNdjsonParser(onLine) {
  let buffer = "";
  const emit = (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      onLine(JSON.parse(trimmed));
    } catch {
      // Ignore a malformed line rather than failing the whole answer.
    }
  };
  return {
    push(chunk) {
      buffer += chunk;
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      lines.forEach(emit);
    },
    flush() {
      emit(buffer);
      buffer = "";
    },
  };
}

/** An error from Ask with the server's status, code and a message meant for people. */
export class AskError extends Error {
  constructor(message, { status = 0, code = null, requestId = null } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

/**
 * POSTs `body` to `url` and reads an NDJSON reply: progress events go to `onEvent`,
 * and it resolves with the `{type:"done"}` line (or the JSON body, for a server that
 * only replies with JSON). Rejects with AskError, or an AbortError when `signal` stops it.
 */
export async function postNdjson(url, body, { onEvent = () => {}, signal } = {}) {
  await serverWake.beforeRequest();

  const res = await fetch(url, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/x-ndjson, application/json",
      "X-Requested-With": "XMLHttpRequest",
      // Local dev sign-in (the axios client adds this too); getDevUser is null outside dev.
      ...(getDevUser() ? { "x-dev-user": getDevUser() } : {}),
    },
    body: JSON.stringify(body),
    signal,
  });
  serverWake.markContact();

  const type = res.headers.get("content-type") || "";
  if (!res.ok) {
    const err = type.includes("application/json") ? await res.json().catch(() => null) : null;
    throw new AskError(err?.error?.message || err?.message || "", {
      status: res.status,
      code: err?.error?.code,
      requestId: err?.error?.requestId ?? res.headers.get("x-request-id"),
    });
  }
  if (!type.includes("application/x-ndjson") || !res.body) {
    return res.json();
  }

  let done = null;
  let failure = null;
  const parser = createNdjsonParser((event) => {
    if (event.type === "done") done = event;
    else if (event.type === "error") failure = event;
    else onEvent(event);
  });

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  for (;;) {
    const { value, done: finished } = await reader.read();
    if (finished) break;
    parser.push(decoder.decode(value, { stream: true }));
  }
  parser.flush();

  if (failure) {
    throw new AskError(failure.message || "", { status: 500, code: failure.code, requestId: failure.requestId });
  }
  if (!done) throw new AskError("", { status: 0, code: "INCOMPLETE" });
  return done;
}

/**
 * Sends one Ask question and streams the reply.
 *
 * `onEvent` receives {type:"status"|"text"|"reset"} events while the answer is
 * worked out. Resolves with the final payload ({response, cities, compare,
 * sessionId, remainingToday}); rejects with AskError, or an AbortError when
 * `signal` stops it. Works with a server that only replies with JSON too.
 */
export function streamAsk({ query, sessionId, onEvent = () => {}, signal }) {
  return postNdjson("/api/ai/query", { query, sessionId }, { onEvent, signal });
}
