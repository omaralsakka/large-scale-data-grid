import { createCustomerBodySchema, EVENTS, updateCustomerBodySchema } from "contracts";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { createCustomer } from "../services/createCustomer.ts";
import { deleteCustomer } from "../services/deleteCustomer.ts";
import { updateCustomer } from "../services/updateCustomer.ts";
import type { WriteApiDeps } from "../types.ts";
import { sendError } from "../utils/sendError.ts";

const idParamsSchema = z.object({ id: z.string().min(1).max(40) });

/** Public writes. Each one commits the customer and an outbox event together. */
export const customerRoutes = (app: FastifyInstance, { db }: WriteApiDeps) => {
  app.post("/api/customers", async (request, reply) => {
    const body = createCustomerBodySchema.safeParse(request.body);
    if (!body.success)
      return sendError(reply, 400, { error: "validation_failed", message: body.error.message });
    const row = await createCustomer(db, body.data);
    request.log.info({ event: EVENTS.changeWrite, kind: "insert", id: row.id }, "customer created");
    return reply.code(201).send(row);
  });

  app.patch("/api/customers/:id", async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    const body = updateCustomerBodySchema.safeParse(request.body);
    if (!body.success)
      return sendError(reply, 400, { error: "validation_failed", message: body.error.message });
    const row = await updateCustomer(db, id, body.data);
    if (!row) return sendError(reply, 404, { error: "not_found", message: `No customer ${id}` });
    request.log.info({ event: EVENTS.changeWrite, kind: "update", id }, "customer updated");
    return row;
  });

  app.delete("/api/customers/:id", async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    if (!(await deleteCustomer(db, id)))
      return sendError(reply, 404, { error: "not_found", message: `No customer ${id}` });
    request.log.info({ event: EVENTS.changeWrite, kind: "delete", id }, "customer deleted");
    return reply.code(204).send();
  });
};
