import { useEffect, useRef } from "react";
import { authBackgroundQueryOptions } from "@/hooks/queries";
import { getErrorMessage } from "@/lib/api-client";
import {
  trackAppearanceTask,
  whenAppearanceCovered,
} from "@/lib/appearance-transition";
import { queryClient } from "@/lib/query-client";
import { preferenceService } from "@/lib/services";
import { useAuthStore } from "@/stores/auth";
import { DEFAULT_FONT_SIZE, useThemeStore, type ThemeState } from "@/stores/theme";
import { useUiStore } from "@/stores/ui";
import { toast } from "@/stores/toast";
import type { ThemePreference, ThemePreferenceRequest } from "@/types/api";

const GUEST_THEME_KEY = "flower.theme.guest";
const SAVE_DELAY = 500;

type ThemePayload = Omit<ThemePreferenceRequest, "backgroundImage"> & {
  backgroundImage: string;
};

function toPayload(state: ThemeState): ThemePayload {
  return {
    mode: state.mode,
    palette: state.palette,
    accent: state.accent,
    customAccent: state.customAccent,
    fontFamily: state.fontFamily,
    fontSize: state.fontSize,
    radius: state.radius,
    density: state.density,
    sidebarStyle: state.sidebarStyle,
    scale: state.scale,
    reduceMotion: state.reduceMotion,
    highContrast: state.highContrast,
    background: state.background,
    backgroundImage: state.backgroundImage,
    backgroundOpacity: state.backgroundOpacity,
    backgroundBlur: state.backgroundBlur,
    componentOpacity: state.componentOpacity,
    sidebarPinned: useUiStore.getState().sidebarPinned,
    sidebarLocked: useUiStore.getState().sidebarLocked,
    topbarVisible: useUiStore.getState().topbarVisible,
    navLayout: useUiStore.getState().navLayout,
    mascotModel: useUiStore.getState().mascotModel,
    mascotCollapsed: useUiStore.getState().mascotCollapsed,
    couponAdminOverviewChart: useUiStore.getState().couponAdminOverviewChart,
    couponAdminVisualStats: useUiStore.getState().couponAdminVisualStats,
    couponStaffOverview: useUiStore.getState().couponStaffOverview,
    couponStaffCardChart: useUiStore.getState().couponStaffCardChart,
  };
}

function normalize(preference: ThemePreference): ThemePayload {
  return {
    mode: preference.mode,
    palette: preference.palette,
    accent: preference.accent,
    customAccent: preference.customAccent,
    fontFamily: preference.fontFamily,
    fontSize: preference.fontSize ?? DEFAULT_FONT_SIZE,
    radius: preference.radius,
    density: preference.density,
    sidebarStyle: preference.sidebarStyle,
    scale: preference.scale,
    reduceMotion: preference.reduceMotion,
    highContrast: preference.highContrast,
    background: preference.background,
    backgroundImage: preference.backgroundImage ?? "",
    backgroundOpacity: preference.backgroundOpacity,
    backgroundBlur: preference.backgroundBlur,
    componentOpacity: preference.componentOpacity,
    sidebarPinned: preference.sidebarPinned ?? false,
    sidebarLocked: preference.sidebarLocked ?? false,
    topbarVisible: preference.topbarVisible ?? true,
    navLayout: preference.navLayout === "top" ? "top" : "sidebar",
    mascotModel: preference.mascotModel === "Ava" ? "Ava" : "Diana",
    mascotCollapsed: preference.mascotCollapsed ?? false,
    couponAdminOverviewChart: preference.couponAdminOverviewChart ?? true,
    couponAdminVisualStats: preference.couponAdminVisualStats ?? true,
    couponStaffOverview: preference.couponStaffOverview ?? false,
    couponStaffCardChart: preference.couponStaffCardChart ?? false,
  };
}

function serialize(payload: ThemePayload): string {
  return JSON.stringify(payload);
}

function applyPayload(payload: ThemePayload) {
  const {
    sidebarPinned,
    sidebarLocked,
    topbarVisible,
    navLayout,
    mascotModel,
    mascotCollapsed,
    couponAdminOverviewChart,
    couponAdminVisualStats,
    couponStaffOverview,
    couponStaffCardChart,
    ...theme
  } = payload;
  useThemeStore.setState({
    ...theme,
    fontSize: theme.fontSize ?? DEFAULT_FONT_SIZE,
  });
  useUiStore.setState({
    sidebarPinned,
    sidebarLocked: sidebarLocked && !sidebarPinned,
    topbarVisible,
    navLayout: navLayout === "top" ? "top" : "sidebar",
    mascotModel: mascotModel === "Ava" ? "Ava" : "Diana",
    mascotCollapsed: mascotCollapsed ?? false,
    couponAdminOverviewChart: couponAdminOverviewChart ?? true,
    couponAdminVisualStats: couponAdminVisualStats ?? true,
    couponStaffOverview: couponStaffOverview ?? false,
    couponStaffCardChart: couponStaffCardChart ?? false,
  });
}

export function ThemePreferenceSync() {
  const status = useAuthStore((state) => state.status);
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const applyingRef = useRef(false);
  const lastSyncedRef = useRef("");
  const prevUserIdRef = useRef<number | null>(useAuthStore.getState().user?.id ?? null);
  const prevStatusRef = useRef(status);
  const timerRef = useRef<number | null>(null);
  const failedRef = useRef(false);

  useEffect(() => {
    const wasAnonymous = prevStatusRef.current === "anonymous";
    prevStatusRef.current = status;
    let cancelled = false;

    if (status !== "authenticated" || userId === null) {
      if (userId === null && prevUserIdRef.current !== null) {
        const task = (async () => {
          const backgroundReady = queryClient
            .prefetchQuery(authBackgroundQueryOptions)
            .catch(() => undefined);
          await whenAppearanceCovered();
          if (cancelled) return;
          prevUserIdRef.current = null;
          applyingRef.current = true;
          try {
            const raw = localStorage.getItem(GUEST_THEME_KEY);
            if (raw) {
              try {
                const guest = JSON.parse(raw) as ThemePayload;
                applyPayload(guest);
                lastSyncedRef.current = serialize(guest);
              } catch {
                useThemeStore.getState().reset();
                lastSyncedRef.current = "";
              }
            } else {
              useThemeStore.getState().reset();
              lastSyncedRef.current = "";
            }
            useUiStore.getState().setSidebarPinned(false);
            useUiStore.getState().setSidebarLocked(false);
            useUiStore.getState().setTopbarVisible(true);
            useUiStore.getState().setNavLayout("sidebar");
            useUiStore.getState().setMascotModel("Diana");
            useUiStore.getState().setMascotCollapsed(false);
          } finally {
            window.setTimeout(() => {
              applyingRef.current = false;
            }, 0);
          }
          await backgroundReady;
        })();
        trackAppearanceTask(task);
      }
      return () => {
        cancelled = true;
      };
    }

    if (prevUserIdRef.current === null && wasAnonymous) {
      localStorage.setItem(GUEST_THEME_KEY, serialize(toPayload(useThemeStore.getState())));
    }
    prevUserIdRef.current = userId;
    failedRef.current = false;

    const task = (async () => {
      try {
        const preference = await preferenceService.get();
        if (cancelled) return;
        if (preference) {
          const payload = normalize(preference);
          await whenAppearanceCovered();
          if (cancelled) return;
          applyingRef.current = true;
          lastSyncedRef.current = serialize(payload);
          applyPayload(payload);
          window.setTimeout(() => {
            applyingRef.current = false;
          }, 0);
          return;
        }
        const payload = toPayload(useThemeStore.getState());
        lastSyncedRef.current = serialize(payload);
        void preferenceService
          .save(payload)
          .then((saved) => {
            if (!cancelled) lastSyncedRef.current = serialize(normalize(saved));
          })
          .catch(() => undefined);
      } catch {
        // 偏好接口不可用时保留本地主题，不阻断页面使用。
        applyingRef.current = false;
      }
    })();
    trackAppearanceTask(task);

    return () => {
      cancelled = true;
    };
  }, [status, userId]);

  useEffect(() => {
    if (status !== "authenticated" || userId === null) return;

    const shouldSync = () => {
      if (applyingRef.current) return false;
      return serialize(toPayload(useThemeStore.getState())) !== lastSyncedRef.current;
    };

    const scheduleSave = () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        const payload = toPayload(useThemeStore.getState());
        void preferenceService
          .save(payload)
          .then((saved) => {
            lastSyncedRef.current = serialize(normalize(saved));
          })
          .catch((error: unknown) => {
            if (failedRef.current) return;
            failedRef.current = true;
            toast.error("外观偏好保存失败", getErrorMessage(error));
          });
      }, SAVE_DELAY);
    };

    const unsubscribeTheme = useThemeStore.subscribe(() => {
      if (!shouldSync()) return;
      scheduleSave();
    });
    const unsubscribeUi = useUiStore.subscribe(() => {
      if (!shouldSync()) return;
      scheduleSave();
    });

    return () => {
      unsubscribeTheme();
      unsubscribeUi();
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [status, userId]);

  return null;
}
