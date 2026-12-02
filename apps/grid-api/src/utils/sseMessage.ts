import type { Change } from "contracts";

/** One SSE `change` event. `id` is the revision, so a reconnect resumes with `Last-Event-ID`. */
export const sseMessage = (change: Change) =>
  `id: ${change.revision}\nevent: change\ndata: ${JSON.stringify(change)}\n\n`;
