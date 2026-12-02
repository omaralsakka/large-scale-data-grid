import type { CustomerRow } from "contracts";
import type { Selectable } from "kysely";
import type { CustomerProjectionTable, CustomersTable } from "../types.ts";

type StoredCustomer = Pick<
  Selectable<CustomersTable> | Selectable<CustomerProjectionTable>,
  | "id"
  | "name"
  | "email"
  | "region"
  | "status"
  | "plan"
  | "orders"
  | "total_spend"
  | "created_at"
  | "version"
>;

/** A stored customer (write table or projection) as the API returns it. */
export const toCustomerRow = (stored: StoredCustomer): CustomerRow => ({
  id: stored.id,
  name: stored.name,
  email: stored.email,
  region: stored.region,
  status: stored.status,
  plan: stored.plan,
  orders: stored.orders,
  totalSpend: stored.total_spend,
  createdAt: stored.created_at.getTime(),
  version: stored.version,
});
