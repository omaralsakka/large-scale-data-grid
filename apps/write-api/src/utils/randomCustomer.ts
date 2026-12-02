import type { CreateCustomerBody } from "contracts";
import { FIRST_NAMES, LAST_NAMES, WEIGHTED_PLANS, WEIGHTED_REGIONS, WEIGHTED_STATUSES } from "db";
import { pick } from "./pick.ts";

/** A new customer "another user" signs up, from the same lists as the seed. */
export const randomCustomer = (random: () => number): CreateCustomerBody => {
  const first = pick(FIRST_NAMES, random);
  const last = pick(LAST_NAMES, random);
  const orders = Math.floor(random() * 5);
  return {
    name: `${first} ${last}`,
    email: `${first}.${last}${Math.floor(random() * 1000)}@example.test`.toLowerCase(),
    region: pick(WEIGHTED_REGIONS, random),
    status: "trial",
    plan: pick(WEIGHTED_PLANS, random),
    orders,
    totalSpend: orders * Math.round(1800 + random() * 9000),
  };
};

export const randomStatus = (random: () => number) => pick(WEIGHTED_STATUSES, random);
