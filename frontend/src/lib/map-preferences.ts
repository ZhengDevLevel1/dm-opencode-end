const SNAP_LANDMARK_KEY = "flower.map.snapToLandmark";
const SHOW_DELIVERY_RADIUS_KEY = "flower.map.showDeliveryRadius";

function storageKey(baseKey: string, userId?: number | string | null): string {
  if (userId === undefined || userId === null || userId === "") {
    return baseKey;
  }
  return `${baseKey}.${userId}`;
}

export function getSnapToLandmark(userId?: number | string | null): boolean {
  try {
    return localStorage.getItem(storageKey(SNAP_LANDMARK_KEY, userId)) === "true";
  } catch {
    return false;
  }
}

export function saveSnapToLandmark(
  userId: number | string | null | undefined,
  value: boolean,
): void {
  try {
    if (value) localStorage.setItem(storageKey(SNAP_LANDMARK_KEY, userId), "true");
    else localStorage.removeItem(storageKey(SNAP_LANDMARK_KEY, userId));
  } catch {
    /* storage unavailable */
  }
}

export function getShowDeliveryRadius(userId?: number | string | null): boolean {
  try {
    return localStorage.getItem(storageKey(SHOW_DELIVERY_RADIUS_KEY, userId)) !== "false";
  } catch {
    return true;
  }
}

export function saveShowDeliveryRadius(
  userId: number | string | null | undefined,
  value: boolean,
): void {
  try {
    if (value) localStorage.removeItem(storageKey(SHOW_DELIVERY_RADIUS_KEY, userId));
    else localStorage.setItem(storageKey(SHOW_DELIVERY_RADIUS_KEY, userId), "false");
  } catch {
    /* storage unavailable */
  }
}
