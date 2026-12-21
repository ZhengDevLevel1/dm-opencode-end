import type { AnnouncementCategory } from "@/types/api";

export const MAX_ACTIVE_ANNOUNCEMENTS = 7;

export const ANNOUNCEMENT_CATEGORY_META: Record<
  AnnouncementCategory,
  { label: string; soft: string }
> = {
  activity: {
    label: "活动",
    soft: "bg-flower-rose/15 text-flower-rose",
  },
  new: {
    label: "上新",
    soft: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  delivery: {
    label: "配送",
    soft: "bg-flower-amber/20 text-amber-700 dark:text-amber-300",
  },
  store: {
    label: "门店",
    soft: "bg-stone-500/10 text-stone-600 dark:text-stone-300",
  },
  holiday: {
    label: "节日",
    soft: "bg-flower-rose/10 text-flower-rose",
  },
};

export const ANNOUNCEMENT_CATEGORY_OPTIONS = (
  Object.keys(ANNOUNCEMENT_CATEGORY_META) as AnnouncementCategory[]
).map((value) => ({
  value,
  label: ANNOUNCEMENT_CATEGORY_META[value].label,
}));
