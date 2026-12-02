import type { CustomerRow } from "contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createMockCustomer, outboxOf, startWriteApi } from "../mocks/writeHarness.ts";

let api: Awaited<ReturnType<typeof startWriteApi>>;

beforeAll(async () => {
  api = await startWriteApi();
});

afterAll(async () => {
  await api.stop();
});

const create = () =>
  api.app.inject({ method: "POST", url: "/api/customers", payload: createMockCustomer() });

describe("customer writes", () => {
  it("creates a customer newer than every seeded one, with its outbox event", async () => {
    const response = await create();
    const row = response.json<CustomerRow>();
    const newestSeeded = await api.db
      .selectFrom("customers")
      .select("created_at")
      .where("id", "=", "cus_00000050")
      .executeTakeFirstOrThrow();

    expect(response.statusCode).toBe(201);
    expect(row.id).toBe("cus_00000051");
    expect(row.createdAt).toBeGreaterThan(newestSeeded.created_at.getTime());
    expect(await outboxOf(api.db, row.id)).toEqual([{ kind: "insert", payload: row }]);
  });

  it("updates with a new version and deletes, each through the outbox", async () => {
    const row = (await create()).json<CustomerRow>();

    const updated = await api.app.inject({
      method: "PATCH",
      url: `/api/customers/${row.id}`,
      payload: { status: "active", orders: 3 },
    });
    const deleted = await api.app.inject({ method: "DELETE", url: `/api/customers/${row.id}` });
    const deletedAgain = await api.app.inject({
      method: "DELETE",
      url: `/api/customers/${row.id}`,
    });

    expect(updated.json()).toMatchObject({ status: "active", orders: 3, version: 2 });
    expect(deleted.statusCode).toBe(204);
    expect(deletedAgain.statusCode).toBe(404);
    expect((await outboxOf(api.db, row.id)).map((event) => event.kind)).toEqual([
      "insert",
      "update",
      "delete",
    ]);
  });

  it("rejects an invalid body without writing anything", async () => {
    const before = await api.db
      .selectFrom("outbox")
      .select(api.db.fn.countAll<number>().as("count"))
      .executeTakeFirstOrThrow();
    const response = await api.app.inject({
      method: "POST",
      url: "/api/customers",
      payload: createMockCustomer({ email: "not-an-email" }),
    });
    const after = await api.db
      .selectFrom("outbox")
      .select(api.db.fn.countAll<number>().as("count"))
      .executeTakeFirstOrThrow();

    expect(response.statusCode).toBe(400);
    expect(after.count).toBe(before.count);
  });
});
