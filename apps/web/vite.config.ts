import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const GRID_API = process.env.GRID_API_URL ?? "http://localhost:3101";
const WRITE_API = process.env.WRITE_API_URL ?? "http://localhost:3102";

/** Same routes as NGINX in the Compose stack, so the app never needs CORS. */
const proxy = {
  "/api/customers": WRITE_API,
  "/admin/live": WRITE_API,
  "/api": GRID_API,
  "/events": GRID_API,
  "/admin/faults": GRID_API,
  "/ws": { target: GRID_API.replace(/^http/, "ws"), ws: true },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5180, strictPort: true, proxy },
  preview: { port: 4180, strictPort: true, proxy },
  build: {
    // AG Grid's core is one large chunk; it is split out so the app shell stays small.
    chunkSizeWarningLimit: 900,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "ag-grid", test: /node_modules[\\/]ag-grid-/ },
            { name: "react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
          ],
        },
      },
    },
  },
  test: {
    environment: "jsdom",
    include: ["src/**/__tests__/**/*.test.{ts,tsx}"],
    setupFiles: ["./src/test/setup.ts"],
    css: true,
    restoreMocks: true,
  },
});
