import {
  DEFAULT_CREDIT_WINDOW,
  serverFrameSchema,
  type ClientFrame,
  type Session,
  type TunnelErrorCode,
} from "contracts";
import type { ChunkErrorCode, Transport, TransportHandlers } from "../types";

const ERROR_CODES: Record<TunnelErrorCode, ChunkErrorCode> = {
  chunk_timeout: "timeout",
  session_expired: "expired",
  no_session: "expired",
  bad_frame: "network",
  internal: "network",
};

const defaultUrl = () =>
  `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}/ws`;

/**
 * Mode B: one WebSocket for everything. `OPEN` grants a credit window; the server then streams
 * chunks ahead and `CHUNK_ACK` frees a credit. Changes arrive as `CHANGE` frames on the same socket.
 */
export const createWsTransport = (
  handlers: TransportHandlers,
  url = defaultUrl(),
  creditWindow = DEFAULT_CREDIT_WINDOW,
): Transport => {
  let socket: WebSocket | null = null;
  let closed = false;
  let waitingReady: { resolve: (session: Session) => void; reject: (error: Error) => void } | null =
    null;

  const send = (frame: ClientFrame) => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(frame));
    return socket?.readyState === WebSocket.OPEN;
  };

  const receive = (data: string) => {
    const parsed = serverFrameSchema.safeParse(JSON.parse(data));
    if (!parsed.success) return;
    const frame = parsed.data;
    switch (frame.type) {
      case "READY":
        waitingReady?.resolve(frame.session);
        waitingReady = null;
        return;
      case "CHUNK":
        handlers.onChunk({
          chunkId: frame.chunkId,
          cursor: frame.cursor,
          direction: frame.direction,
          streamed: frame.streamed,
          chunk: frame.chunk,
        });
        return;
      case "CHANGE":
        handlers.onChange(frame.change);
        return;
      case "ERROR":
        if (frame.chunkId)
          handlers.onChunkError({
            chunkId: frame.chunkId,
            cursor: frame.cursor,
            code: ERROR_CODES[frame.code],
          });
        return;
    }
  };

  const connect = () =>
    new Promise<WebSocket>((resolve, reject) => {
      if (socket?.readyState === WebSocket.OPEN) {
        resolve(socket);
        return;
      }
      handlers.onStatus("connecting");
      const opened = new WebSocket(url);
      opened.addEventListener("open", () => {
        socket = opened;
        handlers.onStatus("open");
        resolve(opened);
      });
      opened.addEventListener("message", (event: MessageEvent<string>) => receive(event.data));
      opened.addEventListener("error", () => reject(new Error("Tunnel unavailable")));
      opened.addEventListener("close", () => {
        if (socket === opened) socket = null;
        waitingReady?.reject(new Error("Tunnel closed"));
        waitingReady = null;
        if (closed) return;
        handlers.onStatus("reconnecting");
        handlers.onSessionLost();
      });
    });

  return {
    mode: "tunnel",
    open: async () => {
      await connect();
      return new Promise<Session>((resolve, reject) => {
        waitingReady = { resolve, reject };
        send({ type: "OPEN", window: creditWindow });
      });
    },
    load: ({ chunkId, cursor, direction, limit, follow }) => {
      if (!send({ type: "LOAD", chunkId, cursor, direction, limit, follow }))
        setTimeout(() => handlers.onChunkError({ chunkId, cursor, code: "network" }), 0);
    },
    ackChunk: (chunkId) => {
      send({ type: "CHUNK_ACK", chunkId });
    },
    ackRevision: (revision) => {
      send({ type: "ACK", revision });
    },
    close: () => {
      closed = true;
      socket?.close();
    },
  };
};
