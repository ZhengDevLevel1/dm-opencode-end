import { api } from "./api-client";

const SESSION_KEY = "flower.recommendation.session";
const SESSION_PATTERN = /^as1\.[0-9a-z]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const MAX_SESSION_LENGTH = 64;

interface AiSessionResponse {
  sessionId: string;
  expiresAt?: string;
}

let pendingSession: Promise<string> | null = null;
let sessionGeneration = 0;

function isUsableSessionId(value: string | null): value is string {
  return Boolean(
    value &&
      value.length <= MAX_SESSION_LENGTH &&
      SESSION_PATTERN.test(value),
  );
}

function readStoredSession(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

function storeSession(sessionId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SESSION_KEY, sessionId);
  } catch {
    // storage unavailable; the in-memory promise still holds this session
  }
}

export async function getClientSessionId(): Promise<string> {
  const stored = readStoredSession();
  if (isUsableSessionId(stored)) return stored;
  if (pendingSession) return pendingSession;

  const generation = sessionGeneration;
  const pending = api
    .post<AiSessionResponse>("/ai/session", undefined, { skipAuthRedirect: true })
    .then((result) => {
      const sessionId = result.sessionId;
      if (!isUsableSessionId(sessionId)) {
        throw new Error("AI 会话签发失败");
      }
      if (generation === sessionGeneration) {
        storeSession(sessionId);
      }
      return sessionId;
    })
    .finally(() => {
      if (generation === sessionGeneration && pendingSession === pending) {
        pendingSession = null;
      }
    });
  pendingSession = pending;
  return pending;
}

export function resetClientSessionId(): void {
  sessionGeneration += 1;
  pendingSession = null;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // storage unavailable
  }
}
