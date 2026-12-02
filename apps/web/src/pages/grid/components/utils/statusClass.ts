import type { CustomerStatus } from "contracts";

export const STATUS_CLASS: Record<CustomerStatus, string> = {
  active: "bg-ok/15 text-ok",
  trial: "bg-accent/15 text-accent",
  paused: "bg-warn/15 text-warn",
  churned: "bg-raised text-fg-subtle",
};
