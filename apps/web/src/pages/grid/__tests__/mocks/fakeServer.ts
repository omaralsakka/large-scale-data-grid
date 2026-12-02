import type { Faults } from "contracts";
import { vi } from "vitest";
import { makeChunk, makeRows, makeSession } from "./factories";

const json = (body: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }),
  );

/** An EventSource that never connects; tests push events through `emit`. */
export class FakeEventSource extends EventTarget {
  static readonly CLOSED = 2;
  static instances: FakeEventSource[] = [];
  readyState = 0;
  url: string;
  constructor(url: string) {
    super();
    this.url = url;
    FakeEventSource.instances.push(this);
  }
  emit(type: string, data: unknown) {
    this.dispatchEvent(new MessageEvent(type, { data: JSON.stringify(data) }));
  }
  close() {
    this.readyState = FakeEventSource.CLOSED;
  }
}

/** A WebSocket that stays connecting forever, so switching modes never touches the network. */
export class FakeWebSocket extends EventTarget {
  static readonly OPEN = 1;
  readyState = 0;
  url: string;
  constructor(url: string) {
    super();
    this.url = url;
  }
  send() {}
  close() {}
}

/** Stubs `fetch` with the grid API's routes, backed by generated rows. Returns the calls made. */
export const installFakeServer = ({ faultsEnabled = true } = {}) => {
  const faults: Faults = {
    chunkTimeoutNext: false,
    chunkTimeoutRate: 0,
    redisDown: false,
    relayDown: false,
  };
  const calls: { method: string; url: string; body?: unknown }[] = [];

  const fetchStub = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input), "http://grid.test");
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? (JSON.parse(init.body) as unknown) : undefined;
    calls.push({ method, url: url.pathname + url.search, body });

    if (url.pathname === "/api/sessions" && method === "POST") return json(makeSession(), 201);
    if (url.pathname.endsWith("/chunks"))
      return json(makeChunk(makeRows(0, 100), { source: "redis" }));
    if (url.pathname === "/admin/faults") {
      if (!faultsEnabled) return json({ error: "not_found" }, 404);
      if (method === "POST") Object.assign(faults, body);
      return json(faults);
    }
    if (url.pathname === "/admin/live") {
      if (!faultsEnabled) return json({ error: "not_found" }, 404);
      const intervalMs = (body as { intervalMs?: number } | undefined)?.intervalMs ?? 0;
      return json({ intervalMs, written: 0 });
    }
    return json({ error: "not_found" }, 404);
  });

  FakeEventSource.instances = [];
  vi.stubGlobal("fetch", fetchStub);
  vi.stubGlobal("EventSource", FakeEventSource);
  vi.stubGlobal("WebSocket", FakeWebSocket);
  return { calls };
};
