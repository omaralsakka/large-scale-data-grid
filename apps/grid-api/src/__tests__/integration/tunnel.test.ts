import type { ServerFrame } from "contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connectTunnel, recordChange, startGridApi } from "../mocks/apiHarness.ts";

let api: Awaited<ReturnType<typeof startGridApi>>;

beforeAll(async () => {
  api = await startGridApi();
});

afterAll(async () => {
  await api.stop();
});

const isType =
  <Type extends ServerFrame["type"]>(type: Type) =>
  (frame: ServerFrame): frame is Extract<ServerFrame, { type: Type }> =>
    frame.type === type;

const settle = () => new Promise((resolve) => setTimeout(resolve, 150));

describe("WebSocket tunnel", () => {
  it("streams ahead only while chunks are unacknowledged within the credit window", async () => {
    const tunnel = await connectTunnel(api.wsUrl);
    tunnel.send({ type: "OPEN", window: 2 });
    await tunnel.next(isType("READY"));

    tunnel.send({ type: "LOAD", chunkId: "c1", cursor: "start", follow: true });
    const requested = await tunnel.next(isType("CHUNK"));
    const streamed = await tunnel.next(isType("CHUNK"));
    await settle();
    const beforeAck = tunnel.frames.filter(isType("CHUNK")).length;

    tunnel.send({ type: "CHUNK_ACK", chunkId: "c1" });
    const afterAck = await tunnel.next(isType("CHUNK"));
    tunnel.close();

    expect(requested).toMatchObject({ chunkId: "c1", streamed: false });
    expect(streamed).toMatchObject({ chunkId: "s1", streamed: true });
    expect(beforeAck).toBe(0);
    expect(afterAck).toMatchObject({ chunkId: "s2", streamed: true });
  });

  it("sends changes after the session's revision and catches up when the relay returns", async () => {
    const tunnel = await connectTunnel(api.wsUrl);
    tunnel.send({ type: "OPEN" });
    const ready = await tunnel.next(isType("READY"));
    const revision = ready.type === "READY" ? ready.session.revision : 0;

    api.feed.publish(await recordChange(api.db, revision + 1));
    const live = await tunnel.next(isType("CHANGE"));

    await api.app.inject({ method: "POST", url: "/admin/faults", payload: { relayDown: true } });
    api.feed.publish(await recordChange(api.db, revision + 2));
    await settle();
    const whileDown = tunnel.frames.filter(isType("CHANGE")).length;
    await api.app.inject({ method: "POST", url: "/admin/faults", payload: { relayDown: false } });
    const caughtUp = await tunnel.next(isType("CHANGE"));
    tunnel.close();

    expect(live).toMatchObject({ change: { revision: revision + 1 } });
    expect(whileDown).toBe(0);
    expect(caughtUp).toMatchObject({ change: { revision: revision + 2 } });
  });

  it("reports a timed-out chunk with its cursor so the client can retry it", async () => {
    const tunnel = await connectTunnel(api.wsUrl);
    tunnel.send({ type: "OPEN" });
    await tunnel.next(isType("READY"));
    await api.app.inject({
      method: "POST",
      url: "/admin/faults",
      payload: { chunkTimeoutNext: true },
    });

    tunnel.send({ type: "LOAD", chunkId: "c9", cursor: "start" });
    const error = await tunnel.next(isType("ERROR"));
    tunnel.close();

    expect(error).toMatchObject({ chunkId: "c9", cursor: "start", code: "chunk_timeout" });
  });
});
