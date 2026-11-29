import { getNetworkSimulation } from "@/data/demo-config";
import type { SeedData } from "@/data/seeds";
import { createId } from "@/lib/utils";
import type { Entity, ID } from "@/types/domain";
import { database, type CollectionName } from "./database";

export class RepositoryError extends Error {
  constructor(
    message: string,
    public readonly code: "network" | "not-found" | "validation" | "conflict" = "network",
  ) {
    super(message);
    this.name = "RepositoryError";
  }
}

/** The acting demo user. A real backend derives the actor from the access token. */
let actorId: ID = "u-john";
export function setMockActor(id: ID) {
  actorId = id;
}
export function getMockActor(): ID {
  return actorId;
}

export function nowIso() {
  return new Date().toISOString();
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Wraps a repository call in a simulated network round trip. Latency and failure
 * rate come from the development network simulator (Settings > General).
 */
export async function request<T>(operation: () => Promise<T>): Promise<T> {
  const { latencyMs, failureRate } = getNetworkSimulation();
  if (latencyMs > 0) await wait(latencyMs * (0.75 + Math.random() * 0.5));
  if (failureRate > 0 && Math.random() < failureRate) {
    throw new RepositoryError("The demo server could not complete the request. Please try again.");
  }
  return operation();
}

type RecordOf<K extends CollectionName> = SeedData[K][number];
export type NewRecord<T extends Entity> = Omit<T, keyof Entity>;

export function collection<K extends CollectionName>(name: K) {
  type T = RecordOf<K>;
  const all = async () => (await database.read(name)) as T[];
  const save = async (records: T[]) => database.write(name, records as SeedData[K]);

  return {
    all,
    save,
    async find(id: ID): Promise<T> {
      const record = (await all()).find((r) => r.id === id);
      if (!record) throw new RepositoryError("The requested record no longer exists.", "not-found");
      return record;
    },
    async insert(input: Omit<T, keyof Entity>, prefix: string): Promise<T> {
      const timestamp = nowIso();
      const record = { ...input, id: createId(prefix), createdAt: timestamp, updatedAt: timestamp } as T;
      await save([...(await all()), record]);
      return record;
    },
    async patch(id: ID, patch: Partial<T>): Promise<T> {
      const records = await all();
      const index = records.findIndex((r) => r.id === id);
      const current = records[index];
      if (index < 0 || !current) throw new RepositoryError("The requested record no longer exists.", "not-found");
      const next = { ...current, ...patch, id, updatedAt: nowIso() } as T;
      const copy = [...records];
      copy[index] = next;
      await save(copy);
      return next;
    },
    async remove(id: ID): Promise<void> {
      await save((await all()).filter((r) => r.id !== id));
    },
  };
}

export async function recordAudit(action: string, entityType: string, entityId: ID, summary: string) {
  await collection("auditEvents").insert({ actorId: getMockActor(), action, entityType, entityId, summary }, "audit");
}
