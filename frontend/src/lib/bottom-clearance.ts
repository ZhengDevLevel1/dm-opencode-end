const FULL_MASCOT_CLEARANCE = "pb-[17rem]";
const COLLAPSED_MASCOT_CLEARANCE = "pb-32";
const BACK_TO_TOP_CLEARANCE = "pb-[11rem]";

export function getBottomClearanceClass({
  mascotVisible,
  mascotCollapsed,
  backToTopVisible,
}: {
  mascotVisible: boolean;
  mascotCollapsed: boolean;
  backToTopVisible: boolean;
}): string | null {
  if (mascotVisible && !mascotCollapsed) return FULL_MASCOT_CLEARANCE;
  if (backToTopVisible) return BACK_TO_TOP_CLEARANCE;
  if (mascotVisible) return COLLAPSED_MASCOT_CLEARANCE;
  return null;
}
