import type { Session } from "contracts";
import type { CreateTransport, LoadMode, LoadRequest, TransportHandlers } from "../../client/types";
import { makeSession } from "./factories";

/** A transport the test drives by hand: it records loads and acks, and exposes the handlers. */
export const createFakeTransport = (mode: LoadMode = "http") => {
  const loads: LoadRequest[] = [];
  const chunkAcks: string[] = [];
  const sessions: Session[] = [];
  let handlers: TransportHandlers | null = null;
  let closed = false;

  const create: CreateTransport = (given) => {
    handlers = given;
    return {
      mode,
      open: () => {
        const session = makeSession({ sessionId: `session-${sessions.length + 1}` });
        sessions.push(session);
        return Promise.resolve(session);
      },
      load: (request) => loads.push(request),
      ackChunk: (chunkId) => chunkAcks.push(chunkId),
      ackRevision: () => undefined,
      close: () => {
        closed = true;
      },
    };
  };

  return {
    create,
    loads,
    chunkAcks,
    sessions,
    isClosed: () => closed,
    handlers: () => {
      if (!handlers) throw new Error("Transport not created yet");
      return handlers;
    },
  };
};
