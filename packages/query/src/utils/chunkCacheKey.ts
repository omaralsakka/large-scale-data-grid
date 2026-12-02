import type { Direction } from "contracts";

/** Sessions on the same revision see the same snapshot, so they share cached chunks. */
export const chunkCacheKey = (
  revision: number,
  direction: Direction,
  cursor: string,
  limit: number,
) => `chunk:${revision}:${direction}:${limit}:${cursor}`;
