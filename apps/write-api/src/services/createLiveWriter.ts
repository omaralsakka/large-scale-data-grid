import { EVENTS, type LiveInterval } from "contracts";
import type { LiveWriter, LiveWriterOptions } from "../types.ts";
import { pick } from "../utils/pick.ts";
import { randomCustomer, randomStatus } from "../utils/randomCustomer.ts";
import { createCustomer } from "./createCustomer.ts";
import { deleteCustomer } from "./deleteCustomer.ts";
import { updateCustomer } from "./updateCustomer.ts";

/** Updates and deletes hit the newest customers, so they land where the visitor is looking. */
const RECENT_POOL = 40;
const INSERT_SHARE = 0.7;
const UPDATE_SHARE = 0.9;

/**
 * Stands in for other users of the system: on a cadence, it creates customers (most of the time),
 * edits one, or deletes one, always through the same outbox path as the public endpoints.
 */
export const createLiveWriter = ({
  db,
  log,
  random = Math.random,
}: LiveWriterOptions): LiveWriter => {
  let intervalMs: LiveInterval = 0;
  let written = 0;
  let timer: NodeJS.Timeout | null = null;

  const recentIds = async () =>
    (
      await db
        .selectFrom("customers")
        .select("id")
        .where("deleted_at", "is", null)
        .orderBy("created_at", "desc")
        .limit(RECENT_POOL)
        .execute()
    ).map((row) => row.id);

  const tick = async () => {
    const roll = random();
    if (roll < INSERT_SHARE) {
      const row = await createCustomer(db, randomCustomer(random));
      log.info({ event: EVENTS.changeWrite, kind: "insert", id: row.id }, "live insert");
    } else {
      const target = pick(await recentIds(), random);
      if (!target) return;
      if (roll < UPDATE_SHARE) {
        const orders = 1 + Math.floor(random() * 3);
        await updateCustomer(db, target, {
          status: randomStatus(random),
          orders,
          totalSpend: orders * 4200,
        });
        log.info({ event: EVENTS.changeWrite, kind: "update", id: target }, "live update");
      } else {
        await deleteCustomer(db, target);
        log.info({ event: EVENTS.changeWrite, kind: "delete", id: target }, "live delete");
      }
    }
    written += 1;
  };

  const stop = () => {
    if (timer) clearInterval(timer);
    timer = null;
  };

  return {
    get: () => ({ intervalMs, written }),
    set: (next) => {
      stop();
      intervalMs = next;
      if (next > 0)
        timer = setInterval(() => {
          tick().catch((error: unknown) => log.warn({ err: error }, "live write failed"));
        }, next);
      return { intervalMs, written };
    },
    tick,
    stop,
  };
};
