import { encodeCursor, type CustomerRow } from "contracts";

export const cursorOf = (row: CustomerRow | undefined) =>
  row ? encodeCursor({ createdAt: row.createdAt, id: row.id }) : null;
