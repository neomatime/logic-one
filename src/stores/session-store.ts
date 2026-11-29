"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * Demo session. This is NOT authentication: it only records which fictional demo
 * account is "signed in". The account's role comes from its user record, so
 * permissions follow the account rather than a switchable setting.
 * Future Microsoft Entra ID sign-in replaces this store.
 */
interface SessionState {
  userId: string | null;
  signIn: (userId: string) => void;
  signOut: () => void;
}

export const DEMO_USER_ID = "u-john";

/** Fictional demo accounts offered on the sign-in screen. Roles come from each user record. */
export const DEMO_ACCOUNTS = [
  { userId: "u-john", label: "John Mathebula — Head of Operations" },
  { userId: "u-naledi", label: "Naledi Mokoena — Process Engineer" },
  { userId: "u-thabo", label: "Thabo Maseko — Software Engineer" },
  { userId: "u-lerato", label: "Lerato Dlamini — People Partner" },
  { userId: "u-ayesha", label: "Ayesha Patel — Compliance Lead" },
  { userId: "u-megan", label: "Megan Fourie — Learning Designer" },
] as const;

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      userId: null,
      signIn: (userId) => set({ userId }),
      signOut: () => set({ userId: null }),
    }),
    {
      name: "logic-one:demo-session",
      version: 2,
      storage: createJSONStorage(() => localStorage),
      migrate: (persisted) => ({ userId: (persisted as { userId?: string | null })?.userId ?? null }) as SessionState,
    },
  ),
);
