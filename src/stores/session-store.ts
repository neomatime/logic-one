"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { RoleKey } from "@/types/domain";

/**
 * Demo session. This is NOT authentication: it only records which seeded demo
 * user is "signed in" and which role the interface should demonstrate.
 * Future Microsoft Entra ID sign-in replaces this store.
 */
interface SessionState {
  userId: string | null;
  roleKey: RoleKey;
  signIn: (roleKey: RoleKey) => void;
  signOut: () => void;
  setRole: (roleKey: RoleKey) => void;
}

export const DEMO_USER_ID = "u-john";

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      userId: null,
      roleKey: "system-admin",
      signIn: (roleKey) => set({ userId: DEMO_USER_ID, roleKey }),
      signOut: () => set({ userId: null }),
      setRole: (roleKey) => set({ roleKey }),
    }),
    { name: "logic-one:demo-session", storage: createJSONStorage(() => localStorage) },
  ),
);
