/** The next page is requested when the last visible row is this close to the loading row. */
export const PREFETCH_ROWS = 50;
export const ROW_HEIGHT_PX = 40;

/** The browser gives up on a chunk request after this long and retries it. */
export const CHUNK_TIMEOUT_MS = 8_000;
export const MAX_AUTO_ATTEMPTS = 4;
export const RETRY_BASE_MS = 500;
export const RETRY_CAP_MS = 30_000;

/** Wait before reopening a session or a change stream that could not connect. */
export const RECONNECT_MS = 2_000;
