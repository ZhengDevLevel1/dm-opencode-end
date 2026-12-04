import { create } from "zustand";
import { persist } from "zustand/middleware";

export type NavLayout = "sidebar" | "top";

interface UiState {
  sidebarPinned: boolean;
  sidebarLocked: boolean;
  topbarVisible: boolean;
  navLayout: NavLayout;
  mobileNavOpen: boolean;
  commandOpen: boolean;
  setSidebarPinned: (value: boolean) => void;
  setSidebarLocked: (value: boolean) => void;
  setTopbarVisible: (value: boolean) => void;
  setNavLayout: (value: NavLayout) => void;
  setMobileNavOpen: (value: boolean) => void;
  setCommandOpen: (value: boolean) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarPinned: false,
      sidebarLocked: false,
      topbarVisible: true,
      navLayout: "sidebar",
      mobileNavOpen: false,
      commandOpen: false,
      setSidebarPinned: (value) =>
        set(value ? { sidebarPinned: true, sidebarLocked: false } : { sidebarPinned: false }),
      setSidebarLocked: (value) =>
        set(value ? { sidebarLocked: true, sidebarPinned: false } : { sidebarLocked: false }),
      setTopbarVisible: (value) => set({ topbarVisible: value }),
      setNavLayout: (value) => set({ navLayout: value }),
      setMobileNavOpen: (value) => set({ mobileNavOpen: value }),
      setCommandOpen: (value) => set({ commandOpen: value }),
    }),
    {
      name: "flower.ui",
      version: 3,
      migrate: (persistedState, version) => {
        if (version < 3) {
          const state = (persistedState ?? {}) as {
            navLayout?: unknown;
            navLayouts?: Partial<Record<"mall" | "staff" | "admin", unknown>>;
          };
          const previousLayout = state.navLayouts?.mall ?? state.navLayout;
          return {
            ...state,
            navLayout: previousLayout === "top" ? "top" : "sidebar",
          };
        }
        return persistedState;
      },
      partialize: (state) => ({
        sidebarPinned: state.sidebarPinned,
        sidebarLocked: state.sidebarLocked,
        topbarVisible: state.topbarVisible,
        navLayout: state.navLayout,
      }),
    },
  ),
);
