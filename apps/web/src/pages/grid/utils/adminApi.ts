import { faultsSchema, liveStateSchema, type FaultPatch, type LiveInterval } from "contracts";

const postJson = (url: string, body: unknown) =>
  fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

/** The demo's fault switches (grid-api). `null` when the stack runs without them. */
export const fetchFaults = async () => {
  const response = await fetch("/admin/faults");
  return response.ok ? faultsSchema.parse(await response.json()) : null;
};

export const patchFaults = async (patch: FaultPatch) => {
  const response = await postJson("/admin/faults", patch);
  if (!response.ok) throw new Error(`Faults refused: ${response.status}`);
  return faultsSchema.parse(await response.json());
};

/** The live writer's cadence (write-api). */
export const fetchLive = async () => {
  const response = await fetch("/admin/live");
  return response.ok ? liveStateSchema.parse(await response.json()) : null;
};

export const postLive = async (intervalMs: LiveInterval) => {
  const response = await postJson("/admin/live", { intervalMs });
  if (!response.ok) throw new Error(`Live writer refused: ${response.status}`);
  return liveStateSchema.parse(await response.json());
};
