import { z } from "zod";

export const REGIONS = ["EU", "US", "APAC", "LATAM"] as const;
export const STATUSES = ["active", "trial", "paused", "churned"] as const;
export const PLANS = ["Free", "Pro", "Business", "Enterprise"] as const;

/** Rows per chunk unless the client asks for another size. */
export const CHUNK_SIZE = 100;
export const MAX_CHUNK_SIZE = 500;

/** Tunnel: chunks the server may stream ahead of the last one the client has seen. */
export const DEFAULT_CREDIT_WINDOW = 2;
export const MAX_CREDIT_WINDOW = 8;

/** Live writer cadences the toolbar offers; 0 is off. */
export const LIVE_INTERVALS_MS = [0, 2000, 5000, 10_000] as const;

export const customerRowSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  email: z.string().min(3),
  region: z.enum(REGIONS),
  status: z.enum(STATUSES),
  plan: z.enum(PLANS),
  orders: z.number().int().nonnegative(),
  /** Cents. */
  totalSpend: z.number().int().nonnegative(),
  /** Epoch ms, millisecond precision. */
  createdAt: z.number().int(),
  /** Bumped by every update; a new customer starts at 1. */
  version: z.number().int().positive(),
});
