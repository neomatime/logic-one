"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { THEME_STORAGE_KEY, type Theme } from "@/lib/theme";

/** Personal light/dark preference (a harmless interface setting, stored locally). */
export const useThemeStore = create<{ theme: Theme; setTheme: (t: Theme) => void; toggle: () => void }>()(
  persist(
    (set, get) => ({
      theme: "light",
      setTheme: (theme) => set({ theme }),
      toggle: () => set({ theme: get().theme === "dark" ? "light" : "dark" }),
    }),
    { name: THEME_STORAGE_KEY, storage: createJSONStorage(() => localStorage) },
  ),
);

