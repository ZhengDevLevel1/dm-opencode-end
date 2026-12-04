import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { usePageTabsStore } from "@/stores/page-tabs";

export function usePageTabTitle(title: string | null | undefined) {
  const { pathname } = useLocation();
  const setTabTitle = usePageTabsStore((state) => state.setTabTitle);

  useEffect(() => {
    const nextTitle = title?.trim();
    if (!nextTitle) return;
    setTabTitle(pathname, nextTitle);
  }, [pathname, setTabTitle, title]);
}
