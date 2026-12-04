import { activityService } from "@/lib/services";
import type { ActivityEventType } from "@/types/api";

const HEARTBEAT_INTERVAL = 30_000;
const EVENT_DEDUPE_MS = 1_500;
const MAX_PENDING_EVENTS = 30;

let activeUserId: number | null = null;
let sessionKey: string | null = null;
let heartbeatTimer: number | null = null;
let heartbeatInFlight = false;
let pendingEvents: Array<{ eventType: ActivityEventType; productId: number }> = [];
let lastEventAt = new Map<string, number>();

function flushPendingEvents() {
  if (!sessionKey) return;
  const events = pendingEvents;
  pendingEvents = [];
  events.forEach(({ eventType, productId }) => {
    void activityService
      .event({ sessionKey: sessionKey ?? undefined, eventType, productId })
      .catch(() => {
        /* activity tracking must never break browsing */
      });
  });
}

async function sendHeartbeat() {
  if (!activeUserId || heartbeatInFlight) return;
  heartbeatInFlight = true;
  try {
    const data = await activityService.heartbeat({
      sessionKey: sessionKey ?? undefined,
    });
    if (!activeUserId) return;
    sessionKey = data.sessionKey;
    flushPendingEvents();
  } catch {
    /* keep the current session and retry on the next interval */
  } finally {
    heartbeatInFlight = false;
  }
}

export function startCustomerActivityTracking(userId: number) {
  if (activeUserId === userId && heartbeatTimer !== null) return;
  stopCustomerActivityTracking();
  activeUserId = userId;
  sessionKey = null;
  lastEventAt = new Map();
  void sendHeartbeat();
  heartbeatTimer = window.setInterval(() => {
    void sendHeartbeat();
  }, HEARTBEAT_INTERVAL);
}

export function stopCustomerActivityTracking() {
  if (heartbeatTimer !== null) {
    window.clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  const previousSession = sessionKey;
  activeUserId = null;
  sessionKey = null;
  heartbeatInFlight = false;
  pendingEvents = [];
  lastEventAt = new Map();
  if (previousSession) {
    void activityService.end(previousSession).catch(() => {
      /* the server also closes stale sessions after the online timeout */
    });
  }
}

export function trackActivityEvent(eventType: ActivityEventType, productId: number) {
  if (!activeUserId || !Number.isInteger(productId) || productId <= 0) return;
  const key = `${eventType}:${productId}`;
  const now = Date.now();
  const previous = lastEventAt.get(key) ?? 0;
  if (now - previous < EVENT_DEDUPE_MS) return;
  lastEventAt.set(key, now);

  if (!sessionKey) {
    if (pendingEvents.length < MAX_PENDING_EVENTS) {
      pendingEvents.push({ eventType, productId });
    }
    return;
  }
  void activityService
    .event({ sessionKey, eventType, productId })
    .catch(() => {
      /* activity tracking must never break browsing */
    });
}

export function trackProductView(productId: number) {
  trackActivityEvent("VIEW_PRODUCT", productId);
}

export function trackProductClick(productId: number) {
  trackActivityEvent("CLICK_PRODUCT", productId);
}
