/**
 * Browser persistence for the prototype.
 *
 * Records live in IndexedDB as one array per collection. Small uploaded file blobs
 * live in a separate object store. When IndexedDB is unavailable (server render,
 * some test environments) the database falls back to memory so the UI keeps working.
 */
import { DEMO_DB_NAME, DEMO_SEED_VERSION } from "@/data/demo-config";
import { createSeedData, type SeedData } from "@/data/seeds";

export type CollectionName = keyof SeedData;

const COLLECTIONS = "collections";
const BLOBS = "blobs";
const META = "meta";
type Store = typeof COLLECTIONS | typeof BLOBS | typeof META;

function hasIndexedDb() {
  return typeof indexedDB !== "undefined";
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DEMO_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const name of [COLLECTIONS, BLOBS, META]) {
          if (!db.objectStoreNames.contains(name)) db.createObjectStore(name);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function idbGet<T>(store: Store, key: string): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(store, "readonly").objectStore(store).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut(store: Store, key: string, value: unknown): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    tx.objectStore(store).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(store: Store, key: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    tx.objectStore(store).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbClearAll(): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([COLLECTIONS, BLOBS, META], "readwrite");
    tx.objectStore(COLLECTIONS).clear();
    tx.objectStore(BLOBS).clear();
    tx.objectStore(META).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/* ------------------------------------------------------------------ */

let cache: SeedData | null = null;
let loading: Promise<SeedData> | null = null;
const memoryBlobs = new Map<string, Blob>();

async function writeAll(data: SeedData) {
  for (const [name, records] of Object.entries(data)) {
    await idbPut(COLLECTIONS, name, records);
  }
  await idbPut(META, "seedVersion", DEMO_SEED_VERSION);
}

async function load(): Promise<SeedData> {
  if (cache) return cache;
  if (!loading) {
    loading = (async () => {
      const seed = createSeedData();
      if (!hasIndexedDb()) {
        cache = seed;
        return seed;
      }
      const version = await idbGet<number>(META, "seedVersion");
      if (version !== DEMO_SEED_VERSION) {
        await idbClearAll();
        await writeAll(seed);
        cache = seed;
        return seed;
      }
      const loaded: Record<string, unknown> = { ...seed };
      for (const name of Object.keys(seed)) {
        const stored = await idbGet<unknown[]>(COLLECTIONS, name);
        if (stored) loaded[name] = stored;
      }
      cache = loaded as unknown as SeedData;
      return cache;
    })().finally(() => {
      loading = null;
    });
  }
  return loading;
}

export const database = {
  async read<K extends CollectionName>(name: K): Promise<SeedData[K]> {
    const data = await load();
    return data[name];
  },

  async write<K extends CollectionName>(name: K, records: SeedData[K]): Promise<void> {
    const data = await load();
    data[name] = records;
    if (hasIndexedDb()) await idbPut(COLLECTIONS, name, records);
  },

  async putBlob(id: string, blob: Blob): Promise<void> {
    if (hasIndexedDb()) await idbPut(BLOBS, id, blob);
    else memoryBlobs.set(id, blob);
  },

  async getBlob(id: string): Promise<Blob | undefined> {
    if (hasIndexedDb()) return idbGet<Blob>(BLOBS, id);
    return memoryBlobs.get(id);
  },

  async deleteBlob(id: string): Promise<void> {
    if (hasIndexedDb()) await idbDelete(BLOBS, id);
    else memoryBlobs.delete(id);
  },

  /** Clears every stored record and blob and re-seeds the demo data. */
  async reset(): Promise<void> {
    const seed = createSeedData();
    if (hasIndexedDb()) {
      await idbClearAll();
      await writeAll(seed);
    }
    memoryBlobs.clear();
    cache = seed;
  },
};
