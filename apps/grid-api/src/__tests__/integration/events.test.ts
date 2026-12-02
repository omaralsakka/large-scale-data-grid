import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { recordChange, startGridApi } from "../mocks/apiHarness.ts";
import { openSse } from "../mocks/sseClient.ts";

let api: Awaited<ReturnType<typeof startGridApi>>;

beforeAll(async () => {
  api = await startGridApi();
});

afterAll(async () => {
  await api.stop();
});

const setRelayDown = (relayDown: boolean) =>
  api.app.inject({ method: "POST", url: "/admin/faults", payload: { relayDown } });

describe("SSE change feed", () => {
  it("replays the change log after `since`, then streams live changes", async () => {
    await recordChange(api.db, 1);
    await recordChange(api.db, 2);
    const stream = await openSse(`${api.baseUrl}/events?since=1`);

    const replayed = await stream.next();
    const live = await recordChange(api.db, 3);
    api.feed.publish(live);
    const streamed = await stream.next();
    stream.close();

    expect(replayed?.revision).toBe(2);
    expect(streamed?.revision).toBe(3);
  });

  it("drops streams while the relay is down; a reconnect with Last-Event-ID loses nothing", async () => {
    const stream = await openSse(`${api.baseUrl}/events?since=3`);
    await setRelayDown(true);
    const missed = await recordChange(api.db, 4);
    api.feed.publish(missed);

    expect(await stream.next()).toBeNull();
    expect((await openSse(`${api.baseUrl}/events?since=3`)).status).toBe(503);

    await setRelayDown(false);
    const resumed = await openSse(`${api.baseUrl}/events`, { "last-event-id": "3" });
    expect((await resumed.next())?.revision).toBe(4);
    resumed.close();
  });
});
