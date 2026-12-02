import type { Faults } from "contracts";
import type { FaultState } from "../types.ts";

const NO_FAULTS: Faults = {
  chunkTimeoutNext: false,
  chunkTimeoutRate: 0,
  redisDown: false,
  relayDown: false,
};

/** Fault switches for this process. `random` is injectable so tests can force a roll. */
export const createFaultState = (random: () => number = Math.random): FaultState => {
  let faults = { ...NO_FAULTS };
  return {
    get: () => ({ ...faults }),
    patch: (patch) => {
      faults = { ...faults, ...patch };
      return { ...faults };
    },
    shouldTimeOut: () => {
      if (faults.chunkTimeoutNext) {
        faults = { ...faults, chunkTimeoutNext: false };
        return true;
      }
      return faults.chunkTimeoutRate > 0 && random() < faults.chunkTimeoutRate;
    },
  };
};
