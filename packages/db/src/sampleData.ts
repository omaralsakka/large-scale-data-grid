import type { CustomerPlan, CustomerRegion, CustomerStatus } from "contracts";

/** The simulator's name lists, so the real grid reads like the simulated one. */
export const FIRST_NAMES = [
  "Lena",
  "Omar",
  "Sofia",
  "Jonas",
  "Amira",
  "Mateo",
  "Hana",
  "Lucas",
  "Nora",
  "Elias",
  "Yara",
  "Felix",
  "Maya",
  "Karim",
  "Ines",
  "Theo",
  "Lara",
  "Samir",
  "Emma",
  "Noah",
] as const;

export const LAST_NAMES = [
  "Schmidt",
  "Haddad",
  "Rossi",
  "Dubois",
  "Nakamura",
  "Silva",
  "Novak",
  "Okafor",
  "Larsen",
  "Moreau",
  "Khan",
  "Becker",
  "Costa",
  "Ivanova",
  "Fischer",
  "Mansour",
  "Garcia",
  "Weber",
] as const;

/** Weighted by repetition: two thirds of customers are in the EU or the US. */
export const WEIGHTED_REGIONS: readonly CustomerRegion[] = [
  "EU",
  "EU",
  "US",
  "US",
  "APAC",
  "LATAM",
];
export const WEIGHTED_STATUSES: readonly CustomerStatus[] = [
  "active",
  "active",
  "active",
  "trial",
  "paused",
  "churned",
];
export const WEIGHTED_PLANS: readonly CustomerPlan[] = [
  "Free",
  "Pro",
  "Pro",
  "Business",
  "Enterprise",
];

/** The newest seeded customer was created at this instant; older ones are 47 s apart. */
export const SEED_EPOCH = "2026-11-29T09:00:00.000Z";
export const SEED_SPACING_SECONDS = 47;

export const DEFAULT_SEED_ROWS = 1_000_000;
export const ID_DIGITS = 8;
