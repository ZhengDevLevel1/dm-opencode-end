export const CHECKOUT_SESSION_KEYS = {
  addressId: "flower.addressId",
  storeId: "flower.storeId",
  deliveryAt: "flower.deliveryAt",
  greetingCard: "flower.greetingCard",
  userCouponId: "flower.userCouponId",
} as const;

export type CheckoutSessionKey =
  (typeof CHECKOUT_SESSION_KEYS)[keyof typeof CHECKOUT_SESSION_KEYS];

export function readCheckoutNumber(key: CheckoutSessionKey): number | null {
  try {
    const raw = sessionStorage.getItem(key);
    const value = raw ? Number(raw) : null;
    return value && Number.isInteger(value) ? value : null;
  } catch {
    return null;
  }
}

export function readCheckoutText(key: CheckoutSessionKey): string {
  try {
    return sessionStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

export function writeCheckoutValue(
  key: CheckoutSessionKey,
  value: string | number | null,
): void {
  try {
    if (value === null || value === "") {
      sessionStorage.removeItem(key);
      return;
    }
    sessionStorage.setItem(key, String(value));
  } catch {
    /* storage unavailable */
  }
}

export function clearCheckoutSession(): void {
  try {
    Object.values(CHECKOUT_SESSION_KEYS).forEach((key) => {
      sessionStorage.removeItem(key);
    });
  } catch {
    /* storage unavailable */
  }
}
