import { useSyncExternalStore } from "react";
import { getAiStatus, subscribeAiStatus } from "@/state/aiStatus";

/** Which AI features are on: `{ ask, summaries }`. See state/aiStatus. */
export function useAiStatus() {
  return useSyncExternalStore(subscribeAiStatus, getAiStatus);
}
