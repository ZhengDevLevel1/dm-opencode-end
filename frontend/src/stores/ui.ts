import { create } from "zustand";
import { persist } from "zustand/middleware";

export type NavLayout = "sidebar" | "top";

interface UiState {
  sidebarPinned: boolean;
  sidebarLocked: boolean;
  topbarVisible: boolean;
  navLayout: NavLayout;
  couponAdminOverviewChart: boolean;
  couponAdminVisualStats: boolean;
  couponStaffOverview: boolean;
  couponStaffCardChart: boolean;
  mobileNavOpen: boolean;
  commandOpen: boolean;
  setSidebarPinned: (value: boolean) => void;
  setSidebarLocked: (value: boolean) => void;
  setTopbarVisible: (value: boolean) => void;
  setNavLayout: (value: NavLayout) => void;
  setCouponAdminOverviewChart: (value: boolean) => void;
  setCouponAdminVisualStats: (value: boolean) => void;
  setCouponStaffOverview: (value: boolean) => void;
  setCouponStaffCardChart: (value: boolean) => void;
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
      couponAdminOverviewChart: true,
      couponAdminVisualStats: true,
      couponStaffOverview: false,
      couponStaffCardChart: false,
      mobileNavOpen: false,
      commandOpen: false,
      setSidebarPinned: (value) =>
        set(value ? { sidebarPinned: true, sidebarLocked: false } : { sidebarPinned: false }),
      setSidebarLocked: (value) =>
        set(value ? { sidebarLocked: true, sidebarPinned: false } : { sidebarLocked: false }),
      setTopbarVisible: (value) => set({ topbarVisible: value }),
      setNavLayout: (value) => set({ navLayout: value }),
      setCouponAdminOverviewChart: (value) => set({ couponAdminOverviewChart: value }),
      setCouponAdminVisualStats: (value) => set({ couponAdminVisualStats: value }),
      setCouponStaffOverview: (value) => set({ couponStaffOverview: value }),
      setCouponStaffCardChart: (value) => set({ couponStaffCardChart: value }),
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
        couponAdminOverviewChart: state.couponAdminOverviewChart,
        couponAdminVisualStats: state.couponAdminVisualStats,
        couponStaffOverview: state.couponStaffOverview,
        couponStaffCardChart: state.couponStaffCardChart,
      }),
    },
  ),
);
