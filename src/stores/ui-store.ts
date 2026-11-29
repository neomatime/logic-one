"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** Harmless interface preferences only. Never put records or personal data here. */
interface UiState {
  documentView: "list" | "grid";
  libraryView: "grid" | "list";
  mobileNavOpen: boolean;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  performancePeriod: "30d" | "12m";
  setPerformancePeriod: (p: "30d" | "12m") => void;
  setDocumentView: (view: "list" | "grid") => void;
  setLibraryView: (view: "grid" | "list") => void;
  setMobileNavOpen: (open: boolean) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      documentView: "list",
      libraryView: "grid",
      mobileNavOpen: false,
      sidebarCollapsed: false,
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      performancePeriod: "30d",
      setPerformancePeriod: (performancePeriod) => set({ performancePeriod }),
      setDocumentView: (documentView) => set({ documentView }),
      setLibraryView: (libraryView) => set({ libraryView }),
      setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
    }),
    {
      name: "logic-one:ui",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ documentView: s.documentView, libraryView: s.libraryView, performancePeriod: s.performancePeriod, sidebarCollapsed: s.sidebarCollapsed }),
    },
  ),
);
