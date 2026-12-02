import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GridPage } from "../../GridPage";
import { useGridStore } from "../../store/useGridStore";
import { installFakeServer } from "../mocks/fakeServer";

beforeEach(() => {
  useGridStore.setState({ mode: "http", cacheRows: 2000, liveIntervalMs: 0, faults: null });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("GridPage", () => {
  it("opens a session and renders the first chunk in the table", async () => {
    const { calls } = installFakeServer();
    render(<GridPage />);

    expect(screen.getByRole("heading", { name: "Customers" })).toBeInTheDocument();
    expect(await screen.findByText("Customer 0")).toBeInTheDocument();
    expect(calls.some((call) => call.method === "POST" && call.url === "/api/sessions")).toBe(true);
    expect(calls.some((call) => call.url.includes("/chunks?cursor=start"))).toBe(true);
    expect(screen.getByText("Redis · 4 ms")).toBeInTheDocument();
  });

  it("switches to the WebSocket tunnel from the toolbar", async () => {
    installFakeServer();
    const user = userEvent.setup();
    render(<GridPage />);
    await screen.findByText("Customer 0");

    await user.click(screen.getByRole("radio", { name: "WebSocket" }));

    expect(screen.getByRole("radio", { name: "WebSocket" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(useGridStore.getState().mode).toBe("tunnel");
  });

  it("turns a fault on through the faults menu", async () => {
    const { calls } = installFakeServer();
    const user = userEvent.setup();
    render(<GridPage />);

    await user.click(await screen.findByRole("button", { name: /Faults/ }));
    await user.click(
      within(screen.getByRole("menu")).getByRole("menuitemcheckbox", { name: /Redis down/ }),
    );

    await waitFor(() =>
      expect(calls).toContainEqual({
        method: "POST",
        url: "/admin/faults",
        body: { redisDown: true },
      }),
    );
    expect(await screen.findByRole("button", { name: "Faults (1)" })).toBeInTheDocument();
  });

  it("sets the live writer's cadence", async () => {
    const { calls } = installFakeServer();
    const user = userEvent.setup();
    render(<GridPage />);
    await screen.findByRole("button", { name: /Faults/ });

    await user.click(screen.getByRole("radio", { name: "2s" }));

    await waitFor(() =>
      expect(calls).toContainEqual({
        method: "POST",
        url: "/admin/live",
        body: { intervalMs: 2000 },
      }),
    );
  });

  it("hides the fault switches when the stack runs without them", async () => {
    installFakeServer({ faultsEnabled: false });
    render(<GridPage />);
    await screen.findByText("Customer 0");

    expect(screen.queryByRole("button", { name: /Faults/ })).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "2s" })).toBeDisabled();
  });
});
