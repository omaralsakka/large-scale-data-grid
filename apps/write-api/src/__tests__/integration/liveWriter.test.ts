import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createLiveWriter } from "../../services/createLiveWriter.ts";
import { startWriteApi } from "../mocks/writeHarness.ts";

let api: Awaited<ReturnType<typeof startWriteApi>>;

beforeAll(async () => {
  api = await startWriteApi();
});

afterAll(async () => {
  await api.stop();
});

const tickWithRoll = (roll: number) =>
  createLiveWriter({ db: api.db, log: api.app.log, random: () => roll }).tick();

describe("live writer", () => {
  it("inserts, updates or deletes by its roll, always through the outbox", async () => {
    await tickWithRoll(0.1);
    await tickWithRoll(0.8);
    await tickWithRoll(0.95);
    const kinds = (await api.db.selectFrom("outbox").select("kind").orderBy("id").execute()).map(
      (event) => event.kind,
    );

    expect(kinds).toEqual(["insert", "update", "delete"]);
  });

  it("changes cadence from the admin endpoint and refuses one it does not offer", async () => {
    const set = await api.app.inject({
      method: "POST",
      url: "/admin/live",
      payload: { intervalMs: 5000 },
    });
    const refused = await api.app.inject({
      method: "POST",
      url: "/admin/live",
      payload: { intervalMs: 7 },
    });
    await api.app.inject({ method: "POST", url: "/admin/live", payload: { intervalMs: 0 } });

    expect(set.json()).toMatchObject({ intervalMs: 5000 });
    expect(refused.statusCode).toBe(400);
  });
});
