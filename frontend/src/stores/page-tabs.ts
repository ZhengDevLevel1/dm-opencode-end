import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface PageTab {
  path: string;
  href: string;
  title?: string;
}

interface PageTabsState {
  tabs: PageTab[];
  ensureTab: (path: string, href: string) => void;
  setTabTitle: (path: string, title: string) => void;
  removeTabs: (paths: string[]) => void;
  reorderTabs: (paths: string[]) => void;
  clear: () => void;
}

const MAX_TAB_TITLE_LENGTH = 80;

function normalizeTabTitle(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const title = value.trim().slice(0, MAX_TAB_TITLE_LENGTH);
  return title || undefined;
}

const MAX_TABS = 24;

function isValidPageTab(value: unknown): value is PageTab {
  if (!value || typeof value !== "object") return false;
  const tab = value as Record<string, unknown>;
  return (
    typeof tab.path === "string" &&
    tab.path.startsWith("/") &&
    !tab.path.startsWith("//") &&
    typeof tab.href === "string" &&
    tab.href.startsWith("/") &&
    !tab.href.startsWith("//") &&
    (tab.title === undefined || typeof tab.title === "string")
  );
}

export const usePageTabsStore = create<PageTabsState>()(
  persist(
    (set) => ({
      tabs: [],
      ensureTab: (path, href) =>
        set((state) => {
          const existing = state.tabs.find((tab) => tab.path === path);
          if (existing) {
            if (existing.href === href) return state;
            return {
              tabs: state.tabs.map((tab) =>
                tab.path === path ? { ...tab, href } : tab,
              ),
            };
          }
          return {
            tabs: [...state.tabs, { path, href }].slice(-MAX_TABS),
          };
        }),
      setTabTitle: (path, title) =>
        set((state) => {
          const nextTitle = normalizeTabTitle(title);
          const existing = state.tabs.find((tab) => tab.path === path);
          if (!existing || !nextTitle || existing.title === nextTitle) return state;
          return {
            tabs: state.tabs.map((tab) =>
              tab.path === path ? { ...tab, title: nextTitle } : tab,
            ),
          };
        }),
      removeTabs: (paths) => {
        if (paths.length === 0) return;
        const removing = new Set(paths);
        set((state) => ({
          tabs: state.tabs.filter((tab) => !removing.has(tab.path)),
        }));
      },
      reorderTabs: (paths) =>
        set((state) => {
          if (paths.length === 0) return state;
          const orderIndex = new Map(
            paths.map((path, index) => [path, index]),
          );
          const reordered = state.tabs
            .filter((tab) => orderIndex.has(tab.path))
            .sort(
              (left, right) =>
                (orderIndex.get(left.path) ?? 0) -
                (orderIndex.get(right.path) ?? 0),
            );
          if (reordered.length === 0) return state;
          let cursor = 0;
          const tabs = state.tabs.map((tab) =>
            orderIndex.has(tab.path) ? reordered[cursor++] : tab,
          );
          const unchanged = tabs.every(
            (tab, index) => tab.path === state.tabs[index]?.path,
          );
          return unchanged ? state : { tabs };
        }),
      clear: () => set({ tabs: [] }),
    }),
    {
      name: "flower.page-tabs",
      version: 1,
      partialize: (state) => ({ tabs: state.tabs }),
      merge: (persistedState, currentState) => {
        const stored = (persistedState as { tabs?: unknown } | undefined)?.tabs;
        const tabs = Array.isArray(stored)
          ? stored
              .filter(isValidPageTab)
              .slice(-MAX_TABS)
              .map((tab) => {
                const title = normalizeTabTitle(tab.title);
                return title ? { ...tab, title } : { path: tab.path, href: tab.href };
              })
          : [];
        return { ...currentState, tabs };
      },
    },
  ),
);
