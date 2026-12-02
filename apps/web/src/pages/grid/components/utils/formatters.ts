const MONEY = new Intl.NumberFormat("en-US", { style: "currency", currency: "EUR" });

/** Cents → "€1,234.56". */
export const formatMoney = (cents: number) => MONEY.format(cents / 100);

/** Epoch ms → "2026-11-29 09:00:47" in UTC, so every visitor sees the same timestamps. */
export const formatTimestamp = (epochMs: number) =>
  new Date(epochMs).toISOString().slice(0, 19).replace("T", " ");
