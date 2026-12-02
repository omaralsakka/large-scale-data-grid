import type { z } from "zod";
import type {
  apiErrorSchema,
  changeKindSchema,
  changeSchema,
  chunkQuerySchema,
  chunkSchema,
  chunkSourceSchema,
  createCustomerBodySchema,
  directionSchema,
  faultPatchSchema,
  faultsSchema,
  liveIntervalSchema,
  liveSettingsSchema,
  liveStateSchema,
  sessionSchema,
  updateCustomerBodySchema,
} from "./api.ts";
import type { customerRowSchema, PLANS, REGIONS, STATUSES } from "./domain.ts";
import type { clientFrameSchema, serverFrameSchema, tunnelErrorCodeSchema } from "./tunnel.ts";

export type CustomerRegion = (typeof REGIONS)[number];
export type CustomerStatus = (typeof STATUSES)[number];
export type CustomerPlan = (typeof PLANS)[number];
export type CustomerRow = z.infer<typeof customerRowSchema>;

export interface CursorPosition {
  createdAt: number;
  id: string;
  /** The chunk starts at this row instead of after it. */
  inclusive?: boolean;
}

export type Direction = z.infer<typeof directionSchema>;
export type ChunkSource = z.infer<typeof chunkSourceSchema>;
export type Session = z.infer<typeof sessionSchema>;
export type ChunkQuery = z.infer<typeof chunkQuerySchema>;
export type Chunk = z.infer<typeof chunkSchema>;
export type ChangeKind = z.infer<typeof changeKindSchema>;
export type Change = z.infer<typeof changeSchema>;
export type Faults = z.infer<typeof faultsSchema>;
export type FaultPatch = z.infer<typeof faultPatchSchema>;
export type LiveInterval = z.infer<typeof liveIntervalSchema>;
export type LiveSettings = z.infer<typeof liveSettingsSchema>;
export type LiveState = z.infer<typeof liveStateSchema>;
export type CreateCustomerBody = z.infer<typeof createCustomerBodySchema>;
export type UpdateCustomerBody = z.infer<typeof updateCustomerBodySchema>;
export type ApiError = z.infer<typeof apiErrorSchema>;

export type ClientFrame = z.input<typeof clientFrameSchema>;
export type ParsedClientFrame = z.infer<typeof clientFrameSchema>;
export type ServerFrame = z.infer<typeof serverFrameSchema>;
export type TunnelErrorCode = z.infer<typeof tunnelErrorCodeSchema>;
