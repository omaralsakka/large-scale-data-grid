import { describe, expect, it } from "vitest";
import type { Slot } from "../../client/types";
import { createSlotsToRows } from "../../components/utils/slotsToRows";
import { makeRow } from "../mocks/factories";

describe("createSlotsToRows", () => {
  it("keeps the row object while its slot looks the same, so AG Grid skips it", () => {
    const toRows = createSlotsToRows();
    const row = makeRow(0);
    const slots: Slot[] = [
      { kind: "row", key: row.id, row },
      { kind: "frontier", key: "frontier-bottom", edge: "bottom", waiting: false },
    ];

    const first = toRows(slots);
    const second = toRows([...slots]);

    expect(second[0]).toBe(first[0]);
    expect(second[1]).toBe(first[1]);
  });

  it("replaces the row object when the slot changes", () => {
    const toRows = createSlotsToRows();
    const row = makeRow(0);
    const [before] = toRows([{ kind: "row", key: row.id, row }]);
    const [after] = toRows([{ kind: "row", key: row.id, row: { ...row, version: 2 } }]);

    expect(after).not.toBe(before);
    expect(after?.slot).toMatchObject({ row: { version: 2 } });
  });
});
