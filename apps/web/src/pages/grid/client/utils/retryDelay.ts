import { RETRY_BASE_MS, RETRY_CAP_MS } from "../constants";

/** Full jitter: random(0, min(cap, base · 2^attempt)) after `attempt` failed attempts. */
export const retryDelay = (attempt: number, random: () => number) =>
  Math.round(random() * Math.min(RETRY_CAP_MS, RETRY_BASE_MS * 2 ** attempt));
