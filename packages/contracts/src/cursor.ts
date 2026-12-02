import { z } from "zod";
import type { CursorPosition } from "./types.ts";

/** The top of the grid: no row before the first chunk. */
export const START_CURSOR = "start";

const positionSchema = z.object({
  createdAt: z.number().int(),
  id: z.string().min(1),
  inclusive: z.boolean().optional(),
});

const toBase64Url = (text: string) =>
  btoa(text).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");

const fromBase64Url = (encoded: string) => atob(encoded.replaceAll("-", "+").replaceAll("_", "/"));

/**
 * Opaque keyset cursor: the row a chunk starts after (or before). `inclusive` makes the chunk
 * start at that row, which a rebased session uses to reload from the row the visitor was reading.
 */
export const encodeCursor = (position: CursorPosition) => toBase64Url(JSON.stringify(position));

/** `null` for the start cursor; throws on anything that is not a cursor this API issued. */
export const decodeCursor = (cursor: string): CursorPosition | null => {
  if (cursor === START_CURSOR) return null;
  try {
    return positionSchema.parse(JSON.parse(fromBase64Url(cursor)));
  } catch {
    throw new Error(`Invalid cursor: ${cursor}`);
  }
};
