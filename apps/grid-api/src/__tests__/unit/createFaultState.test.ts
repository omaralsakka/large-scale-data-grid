import { describe, expect, it } from "vitest";
import { createFaultState } from "../../services/createFaultState.ts";

describe("createFaultState", () => {
  it("times out exactly one chunk after chunkTimeoutNext", () => {
    const faults = createFaultState(() => 0.99);
    faults.patch({ chunkTimeoutNext: true });

    expect([faults.shouldTimeOut(), faults.shouldTimeOut()]).toEqual([true, false]);
    expect(faults.get().chunkTimeoutNext).toBe(false);
  });

  it("times out a share of chunks by the configured rate", () => {
    const rolls = [0.1, 0.5];
    const faults = createFaultState(() => rolls.shift() ?? 1);
    faults.patch({ chunkTimeoutRate: 0.3 });

    expect([faults.shouldTimeOut(), faults.shouldTimeOut()]).toEqual([true, false]);
  });
});
