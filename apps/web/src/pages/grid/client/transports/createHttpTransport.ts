import { changeSchema, chunkSchema, sessionSchema, type Session } from "contracts";
import { CHUNK_TIMEOUT_MS, RECONNECT_MS } from "../constants";
import type { LoadRequest, Transport, TransportHandlers } from "../types";

const GATEWAY_TIMEOUT = 504;
const GONE = 410;

/**
 * Mode A: `POST /api/sessions`, one `GET …/chunks?cursor` per chunk, and live changes over an
 * SSE stream that resumes from the last revision it delivered.
 */
export const createHttpTransport = (handlers: TransportHandlers, baseUrl = ""): Transport => {
  let session: Session | null = null;
  let events: EventSource | null = null;
  let lastRevision = 0;
  let closed = false;
  let reconnect: ReturnType<typeof setTimeout> | null = null;

  const connectEvents = () => {
    events?.close();
    if (closed || !session) return;
    handlers.onStatus("connecting");
    const source = new EventSource(`${baseUrl}/events?since=${lastRevision}`);
    events = source;
    source.addEventListener("open", () => handlers.onStatus("open"));
    source.addEventListener("change", (event: MessageEvent<string>) => {
      const change = changeSchema.safeParse(JSON.parse(event.data));
      if (!change.success || closed) return;
      lastRevision = Math.max(lastRevision, change.data.revision);
      handlers.onChange(change.data);
    });
    source.addEventListener("error", () => {
      if (closed) return;
      handlers.onStatus("reconnecting");
      // A 503 (relay down) closes the EventSource for good; reopen it from the last revision.
      if (source.readyState === EventSource.CLOSED) {
        if (reconnect) clearTimeout(reconnect);
        reconnect = setTimeout(connectEvents, RECONNECT_MS);
      }
    });
  };

  const load = ({ chunkId, cursor, direction, limit }: LoadRequest) => {
    if (!session) {
      handlers.onChunkError({ chunkId, cursor, code: "expired" });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CHUNK_TIMEOUT_MS);
    const query = new URLSearchParams({ cursor, direction, limit: String(limit) });
    fetch(`${baseUrl}/api/sessions/${session.sessionId}/chunks?${query.toString()}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (closed) return;
        if (response.status === GONE) handlers.onChunkError({ chunkId, cursor, code: "expired" });
        else if (!response.ok)
          handlers.onChunkError({
            chunkId,
            cursor,
            code: response.status === GATEWAY_TIMEOUT ? "timeout" : "network",
          });
        else {
          const chunk = chunkSchema.parse(await response.json());
          handlers.onChunk({ chunkId, cursor, direction, streamed: false, chunk });
        }
      })
      .catch(() => {
        if (!closed)
          handlers.onChunkError({
            chunkId,
            cursor,
            code: controller.signal.aborted ? "timeout" : "network",
          });
      })
      .finally(() => clearTimeout(timer));
  };

  return {
    mode: "http",
    open: async () => {
      const response = await fetch(`${baseUrl}/api/sessions`, { method: "POST" });
      if (!response.ok) throw new Error(`Session refused: ${response.status}`);
      session = sessionSchema.parse(await response.json());
      lastRevision = session.revision;
      connectEvents();
      return session;
    },
    load,
    ackChunk: () => undefined,
    ackRevision: () => undefined,
    close: () => {
      closed = true;
      if (reconnect) clearTimeout(reconnect);
      events?.close();
    },
  };
};
