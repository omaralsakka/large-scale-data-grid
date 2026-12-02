import { decodeCursor } from "contracts";

export const isValidCursor = (cursor: string) => {
  try {
    decodeCursor(cursor);
    return true;
  } catch {
    return false;
  }
};
