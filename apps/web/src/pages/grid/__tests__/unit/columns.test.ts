import { describe, expect, it } from "vitest";
import { COLUMNS, DEFAULT_COLUMN } from "../../components/utils/columns";

describe("COLUMNS", () => {
  it("lets the visitor reorder every column except the customer id, which placeholders span from", () => {
    const [first, ...rest] = COLUMNS;

    expect(DEFAULT_COLUMN.suppressMovable).toBeFalsy();
    expect(first).toMatchObject({ colId: "id", lockPosition: "left" });
    expect(rest.every((column) => !column.lockPosition && !column.suppressMovable)).toBe(true);
  });
});
