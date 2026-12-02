import type { ColumnType, Generated } from "kysely";
import type { ChangeKind, CustomerPlan, CustomerRegion, CustomerStatus } from "contracts";

type Timestamp = ColumnType<Date, Date | string | undefined, Date | string>;

export interface CustomersTable {
  id: string;
  name: string;
  email: string;
  region: CustomerRegion;
  status: CustomerStatus;
  plan: CustomerPlan;
  orders: Generated<number>;
  total_spend: Generated<number>;
  created_at: Timestamp;
  updated_at: Timestamp;
  version: Generated<number>;
  deleted_at: ColumnType<Date | null, Date | string | null | undefined, Date | string | null>;
}

export interface OutboxTable {
  id: Generated<number>;
  customer_id: string;
  kind: ChangeKind;
  payload: unknown;
  created_at: Timestamp;
  projected_at: ColumnType<Date | null, Date | string | null | undefined, Date | string | null>;
}

export interface CustomerProjectionTable {
  id: string;
  name: string;
  email: string;
  region: CustomerRegion;
  status: CustomerStatus;
  plan: CustomerPlan;
  orders: number;
  total_spend: number;
  created_at: ColumnType<Date, Date | string, Date | string>;
  version: number;
  inserted_rev: Generated<number>;
  deleted_rev: number | null;
}

export interface ProjectionStateTable {
  id: Generated<number>;
  revision: number;
  row_count: number;
}

export interface ChangesTable {
  revision: number;
  kind: ChangeKind;
  customer_id: string;
  row: unknown;
  created_at: Timestamp;
}

export interface GridSessionsTable {
  id: Generated<string>;
  revision: number;
  created_at: Timestamp;
  expires_at: ColumnType<Date, Date | string, Date | string>;
}

export interface Database {
  customers: CustomersTable;
  outbox: OutboxTable;
  customer_projection: CustomerProjectionTable;
  projection_state: ProjectionStateTable;
  changes: ChangesTable;
  grid_sessions: GridSessionsTable;
}

export interface SeedOptions {
  rows: number;
  /** Rows per INSERT statement. */
  batchSize?: number;
  onProgress?: (seeded: number) => void;
}
