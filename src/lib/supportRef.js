/**
 * Server errors (5xx) carry a request id. Showing its first 8 characters as a
 * "ref" lets someone reporting a problem point at the exact request in the logs.
 * Client errors (4xx, like a validation message) are left alone: they explain
 * themselves and the ref would only be noise.
 */

/** "ref 1a2b3c4d", or "" when there's nothing to show. */
export function supportRef(requestId) {
  const id = String(requestId || "").trim();
  return id ? `ref ${id.slice(0, 8)}` : "";
}

/** Appends the ref to a message once: "Something broke. (ref 1a2b3c4d)". */
export function withSupportRef(message, requestId) {
  const ref = supportRef(requestId);
  const text = String(message || "").trim();
  if (!ref || text.includes(ref)) return text;
  return text ? `${text} (${ref})` : `Something went wrong (${ref})`;
}

/**
 * Mutates an axios error so `err.response.data.error.message` ends with the ref
 * when the server failed (5xx). Every page already shows that message, so they
 * all get the ref without changes.
 */
export function addRefToAxiosError(error) {
  const res = error?.response;
  const body = res?.data?.error;
  if (!res || res.status < 500 || !body?.requestId) return error;
  body.message = withSupportRef(body.message, body.requestId);
  return error;
}
