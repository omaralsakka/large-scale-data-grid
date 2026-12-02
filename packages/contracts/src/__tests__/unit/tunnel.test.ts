import { describe, expect, it } from "vitest";
import { DEFAULT_CREDIT_WINDOW } from "../../domain.ts";
import { clientFrameSchema } from "../../tunnel.ts";

describe("tunnel frames", () => {
  it("fills LOAD and OPEN defaults", () => {
    expect(clientFrameSchema.parse({ type: "LOAD", chunkId: "c1", cursor: "start" })).toEqual({
      type: "LOAD",
      chunkId: "c1",
      cursor: "start",
      direction: "after",
      limit: 100,
      follow: false,
    });
    expect(clientFrameSchema.parse({ type: "OPEN" })).toEqual({
      type: "OPEN",
      window: DEFAULT_CREDIT_WINDOW,
    });
  });

  it("rejects an unknown frame type and an oversized credit window", () => {
    expect(clientFrameSchema.safeParse({ type: "DROP_TABLE" }).success).toBe(false);
    expect(clientFrameSchema.safeParse({ type: "OPEN", window: 99 }).success).toBe(false);
  });
});
