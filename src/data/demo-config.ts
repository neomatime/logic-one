/**
 * Demo configuration. Controls the simulated network used by the mock repositories
 * so that loading, error and retry states can be exercised during development.
 * Stored in localStorage because it is a harmless interface preference.
 */
export interface NetworkSimulation {
  latencyMs: number;
  failureRate: number; // 0..1, development builds only
}

export const DEMO_SEED_VERSION = 23;
export const DEMO_DB_NAME = "logic-one-demo";
const STORAGE_KEY = "logic-one:network-simulation";

export const DEFAULT_SIMULATION: NetworkSimulation = { latencyMs: 250, failureRate: 0 };

export function isDevelopment() {
  return process.env.NODE_ENV !== "production";
}

export function getNetworkSimulation(): NetworkSimulation {
  if (process.env.NODE_ENV === "test") return { latencyMs: 0, failureRate: 0 };
  if (typeof window === "undefined") return DEFAULT_SIMULATION;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SIMULATION;
    const parsed = JSON.parse(raw) as Partial<NetworkSimulation>;
    return {
      latencyMs: typeof parsed.latencyMs === "number" ? parsed.latencyMs : DEFAULT_SIMULATION.latencyMs,
      failureRate: isDevelopment() && typeof parsed.failureRate === "number" ? parsed.failureRate : 0,
    };
  } catch {
    return DEFAULT_SIMULATION;
  }
}

export function setNetworkSimulation(value: NetworkSimulation) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
}

/** Uploaded files larger than this are recorded as metadata only, to keep browser storage small. */
export const MAX_STORED_FILE_BYTES = 15 * 1024 * 1024;
