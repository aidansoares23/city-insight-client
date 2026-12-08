/**
 * The message to show for a failed API call: the server's own message when it sent one
 * (validation errors, "City not found", 5xx with a support ref), otherwise `fallback`.
 */
export function errorText(err, fallback = "Something went wrong.") {
  return err?.response?.data?.error?.message || fallback;
}
