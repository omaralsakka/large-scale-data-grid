import { describe, expect, it } from "vitest";
import { decodeCursor, encodeCursor, START_CURSOR } from "../../cursor.ts";

describe("cursor", () => {
  it("round-trips a keyset position without URL-unsafe characters", () => {
    const position = { createdAt: 1_764_406_800_123, id: "cus_00012345", inclusive: true };
    const cursor = encodeCursor(position);

    expect(cursor).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeCursor(cursor)).toEqual(position);
  });

  it("reads the start cursor as no position", () => {
    expect(decodeCursor(START_CURSOR)).toBeNull();
  });

  it("rejects a cursor it did not issue", () => {
    expect(() => decodeCursor("not-a-cursor")).toThrow(/Invalid cursor/);
    expect(() => decodeCursor(encodeCursor({ createdAt: 1.5, id: "x" }))).toThrow(/Invalid cursor/);
  });
});
