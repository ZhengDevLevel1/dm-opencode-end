import { clearCheckoutSession } from "./checkout-session";

const MERCHANT_DRAFT_PREFIX = "flower.merchant-draft.";
const MERCHANT_ADVICE_DRAFT_PREFIX = "flower.merchant-advice.draft.";

function removeStoragePrefix(prefix: string): void {
  try {
    Object.keys(localStorage).forEach((key) => {
      if (key === prefix || key.startsWith(`${prefix}.`)) {
        localStorage.removeItem(key);
      }
    });
  } catch {
    /* storage unavailable */
  }
}

export function clearUserBrowserState(userId?: number | null): void {
  clearCheckoutSession();
  const suffix = userId ?? "guest";
  removeStoragePrefix(`${MERCHANT_DRAFT_PREFIX}${suffix}`);
  removeStoragePrefix(`${MERCHANT_ADVICE_DRAFT_PREFIX}${suffix}`);
}
