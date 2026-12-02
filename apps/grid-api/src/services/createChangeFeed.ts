import type { ChangeFeed, FeedListener } from "../types.ts";

/**
 * Fans every published change out to the connected browsers. With the relay down, changes are
 * dropped here (they stay in the change log) and listeners are told, so they can catch up later.
 */
export const createChangeFeed = (): ChangeFeed => {
  const listeners = new Set<FeedListener>();
  let relayDown = false;

  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    publish: (change) => {
      if (relayDown) return;
      for (const listener of listeners) listener.onChange(change);
    },
    setRelayDown: (down) => {
      if (down === relayDown) return;
      relayDown = down;
      for (const listener of [...listeners]) {
        if (down) listener.onRelayDown();
        else listener.onRelayUp();
      }
    },
    isRelayDown: () => relayDown,
  };
};
