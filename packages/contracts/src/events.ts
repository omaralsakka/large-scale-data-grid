/**
 * Event names shared with the Large-Scale Data Grid simulator. Services log them as `event`, so a
 * log line reads like a step on the simulator's timeline.
 */
export const EVENTS = {
  sessionOpen: "session.open",
  sessionReady: "session.ready",
  sessionExpired: "session.expired",
  sessionRebased: "session.rebased",
  tunnelOpen: "tunnel.open",
  tunnelReady: "tunnel.ready",
  chunkRequest: "chunk.request",
  cacheHit: "cache.hit",
  cacheMiss: "cache.miss",
  dbQuery: "db.query",
  chunkReady: "chunk.ready",
  chunkAck: "chunk.ack",
  chunkFailed: "chunk.failed",
  chunkRetry: "chunk.retry",
  chunkEvicted: "chunk.evicted",
  changeWrite: "change.write",
  changeProjected: "change.projected",
  changeReceived: "change.received",
  changeApplied: "change.applied",
  anchorCorrected: "anchor.corrected",
  relayReplay: "relay.replay",
  faultInjected: "fault.injected",
} as const;

/** Redis pub/sub channel the projector publishes every change on. */
export const CHANGES_CHANNEL = "grid:changes";
