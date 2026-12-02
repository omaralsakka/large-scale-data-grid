import { createHttpTransport } from "../client/transports/createHttpTransport";
import { createWsTransport } from "../client/transports/createWsTransport";
import { createGridStore } from "./createGridStore";

export const useGridStore = createGridStore({
  http: (handlers) => createHttpTransport(handlers),
  tunnel: (handlers) => createWsTransport(handlers),
});
