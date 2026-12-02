import { EVENTS } from "contracts";
import type { ProjectorDeps, Publish } from "../types.ts";
import { sleep } from "../utils/sleep.ts";
import { projectBatch } from "./projectBatch.ts";

/**
 * Polls the outbox until `signal` aborts. Changes are committed before they are published, so a
 * failed publish loses nothing: clients replay the change log on reconnect.
 */
export const runProjector = async (
  { db, log, pollMs, batchSize }: ProjectorDeps,
  publish: Publish,
  signal: AbortSignal,
) => {
  while (!signal.aborted) {
    try {
      const changes = await projectBatch(db, batchSize);
      if (changes.length > 0) {
        log.info(
          {
            event: EVENTS.changeProjected,
            count: changes.length,
            revision: changes.at(-1)?.revision,
          },
          "projected",
        );
        await publish(changes).catch((error: unknown) =>
          log.warn({ err: error }, "publish failed"),
        );
        continue;
      }
    } catch (error) {
      log.error({ err: error }, "projection failed");
    }
    await sleep(pollMs);
  }
};
