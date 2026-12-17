import { create } from "zustand";
import { persist } from "zustand/middleware";

export type NavLayout = "sidebar" | "top";
export type MascotModel = "Diana" | "Ava";

interface UiState {
  sidebarPinned: boolean;
  sidebarLocked: boolean;
  topbarVisible: boolean;
  navLayout: NavLayout;
  mascotModel: MascotModel;
  mascotCollapsed: boolean;
  authMascotModel: MascotModel;
  authMascotCollapsed: boolean;
  hideBackToTop: boolean;
  hideMascot: boolean;
  chatScrollCollapsed: boolean;
  staffChatScrollCollapsed: boolean;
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
  setMascotModel: (value: MascotModel) => void;
  setMascotCollapsed: (value: boolean) => void;
  setAuthMascotModel: (value: MascotModel) => void;
  setAuthMascotCollapsed: (value: boolean) => void;
  setHideBackToTop: (value: boolean) => void;
  setHideMascot: (value: boolean) => void;
  setChatScrollCollapsed: (value: boolean) => void;
  setStaffChatScrollCollapsed: (value: boolean) => void;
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
      mascotModel: "Diana",
      mascotCollapsed: false,
      authMascotModel: "Diana",
      authMascotCollapsed: false,
      hideBackToTop: false,
      hideMascot: false,
      chatScrollCollapsed: false,
      staffChatScrollCollapsed: false,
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
      setMascotModel: (value) => set({ mascotModel: value }),
      setMascotCollapsed: (value) => set({ mascotCollapsed: value }),
      setAuthMascotModel: (value) => set({ authMascotModel: value }),
      setAuthMascotCollapsed: (value) => set({ authMascotCollapsed: value }),
      setHideBackToTop: (value) => set({ hideBackToTop: value }),
      setHideMascot: (value) => set({ hideMascot: value }),
      setChatScrollCollapsed: (value) => set({ chatScrollCollapsed: value }),
      setStaffChatScrollCollapsed: (value) => set({ staffChatScrollCollapsed: value }),
      setCouponAdminOverviewChart: (value) => set({ couponAdminOverviewChart: value }),
      setCouponAdminVisualStats: (value) => set({ couponAdminVisualStats: value }),
      setCouponStaffOverview: (value) => set({ couponStaffOverview: value }),
      setCouponStaffCardChart: (value) => set({ couponStaffCardChart: value }),
      setMobileNavOpen: (value) => set({ mobileNavOpen: value }),
      setCommandOpen: (value) => set({ commandOpen: value }),
    }),
    {
      name: "flower.ui",
      version: 6,
      migrate: (persistedState, version) => {
        const state = (persistedState ?? {}) as {
          navLayout?: unknown;
          navLayouts?: Partial<Record<"mall" | "staff" | "admin", unknown>>;
          mascotModel?: unknown;
          mascotCollapsed?: unknown;
          authMascotModel?: unknown;
          authMascotCollapsed?: unknown;
          hideBackToTop?: unknown;
          hideMascot?: unknown;
          chatScrollCollapsed?: unknown;
          staffChatScrollCollapsed?: unknown;
        };
        const previousLayout =
          version < 3 ? state.navLayouts?.mall ?? state.navLayout : state.navLayout;
        return {
          ...state,
          navLayout: previousLayout === "top" ? "top" : "sidebar",
          mascotModel: state.mascotModel === "Ava" ? "Ava" : "Diana",
          mascotCollapsed: Boolean(state.mascotCollapsed),
          authMascotModel: state.authMascotModel === "Ava" ? "Ava" : "Diana",
          authMascotCollapsed: Boolean(state.authMascotCollapsed),
          hideBackToTop: Boolean(state.hideBackToTop),
          hideMascot: Boolean(state.hideMascot),
          chatScrollCollapsed: Boolean(state.chatScrollCollapsed),
          staffChatScrollCollapsed: Boolean(state.staffChatScrollCollapsed),
        } as UiState;
      },
      partialize: (state) => ({
        sidebarPinned: state.sidebarPinned,
        sidebarLocked: state.sidebarLocked,
        topbarVisible: state.topbarVisible,
        navLayout: state.navLayout,
        mascotModel: state.mascotModel,
        mascotCollapsed: state.mascotCollapsed,
        authMascotModel: state.authMascotModel,
        authMascotCollapsed: state.authMascotCollapsed,
        hideBackToTop: state.hideBackToTop,
        hideMascot: state.hideMascot,
        chatScrollCollapsed: state.chatScrollCollapsed,
        staffChatScrollCollapsed: state.staffChatScrollCollapsed,
        couponAdminOverviewChart: state.couponAdminOverviewChart,
        couponAdminVisualStats: state.couponAdminVisualStats,
        couponStaffOverview: state.couponStaffOverview,
        couponStaffCardChart: state.couponStaffCardChart,
      }),
    },
  ),
);
