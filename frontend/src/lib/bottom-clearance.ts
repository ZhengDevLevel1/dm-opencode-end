const FULL_MASCOT_CLEARANCE = "pb-[17rem]";
const BACK_TO_TOP_CLEARANCE = "pb-[11rem]";

export function getBottomClearanceClass({
  mascotVisible,
  backToTopVisible,
}: {
  mascotVisible: boolean;
  backToTopVisible: boolean;
}): string | null {
  if (mascotVisible) return FULL_MASCOT_CLEARANCE;
  if (backToTopVisible) return BACK_TO_TOP_CLEARANCE;
  return null;
}
