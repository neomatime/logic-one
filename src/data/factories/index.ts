/** Deterministic helpers used to build coherent demo data. */

export function createRandom(seed: number) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int(min: number, max: number) {
      return Math.floor(next() * (max - min + 1)) + min;
    },
    pick<T>(items: readonly T[]): T {
      return items[Math.floor(next() * items.length)] as T;
    },
    chance(probability: number) {
      return next() < probability;
    },
  };
}

export interface SeedClock {
  now: Date;
  iso(daysOffset?: number, hour?: number, minute?: number): string;
}

/** All seeded dates are relative to the moment the demo data is created. */
export function createClock(now = new Date()): SeedClock {
  return {
    now,
    iso(daysOffset = 0, hour?: number, minute = 0) {
      const date = new Date(now);
      date.setDate(date.getDate() + daysOffset);
      if (hour !== undefined) date.setHours(hour, minute, 0, 0);
      return date.toISOString();
    },
  };
}

export function stamp(clock: SeedClock, daysAgo = 60) {
  const iso = clock.iso(-daysAgo);
  return { createdAt: iso, updatedAt: iso };
}

export function slug(text: string) {
  return text
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
