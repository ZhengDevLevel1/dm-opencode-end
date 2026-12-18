import { useSyncExternalStore } from "react";

type Updater<T> = T | ((previous: T) => T);

interface ChatRuntimeState<TMessage> {
  activeId: number | null;
  messageStores: Record<string, TMessage[]>;
  streamingKeys: Set<string>;
}

export class ChatRuntime<TMessage> {
  readonly streams = new Map<string, AbortController>();
  readonly localKeys = new Set<string>();
  readonly activeIdRef: { current: number | null } = { current: null };
  private listeners = new Set<() => void>();
  private state: ChatRuntimeState<TMessage> = {
    activeId: null,
    messageStores: {},
    streamingKeys: new Set(),
  };

  getSnapshot = () => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  setActiveId = (value: Updater<number | null>) => {
    const next =
      typeof value === "function" ? value(this.state.activeId) : value;
    if (Object.is(next, this.state.activeId)) return;
    this.state = { ...this.state, activeId: next };
    this.emit();
  };

  setMessageStores = (
    value: Updater<Record<string, TMessage[]>>,
  ) => {
    const next =
      typeof value === "function" ? value(this.state.messageStores) : value;
    if (Object.is(next, this.state.messageStores)) return;
    this.state = { ...this.state, messageStores: next };
    this.emit();
  };

  setStreamingKeys = (value: Updater<Set<string>>) => {
    const next =
      typeof value === "function" ? value(this.state.streamingKeys) : value;
    if (Object.is(next, this.state.streamingKeys)) return;
    this.state = { ...this.state, streamingKeys: next };
    this.emit();
  };

  reset = () => {
    this.streams.forEach((controller) => controller.abort());
    this.streams.clear();
    this.localKeys.clear();
    this.activeIdRef.current = null;
    this.state = {
      activeId: null,
      messageStores: {},
      streamingKeys: new Set(),
    };
    this.emit();
  };

  private emit() {
    this.listeners.forEach((listener) => listener());
  }
}

export interface DeltaBuffer {
  push: (delta: string) => void;
  flush: () => void;
}

export function createDeltaBuffer(onFlush: (delta: string) => void): DeltaBuffer {
  let buffer = "";
  let frame: number | null = null;

  const drain = () => {
    if (!buffer) return;
    const pending = buffer;
    buffer = "";
    onFlush(pending);
  };

  const flush = () => {
    if (frame !== null) {
      window.cancelAnimationFrame(frame);
      frame = null;
    }
    drain();
  };

  const push = (delta: string) => {
    if (!delta) return;
    buffer += delta;
    if (frame !== null) return;
    frame = window.requestAnimationFrame(() => {
      frame = null;
      drain();
    });
  };

  return { push, flush };
}

const runtimes = new Map<string, unknown>();

export function getChatRuntime<TMessage>(key: string): ChatRuntime<TMessage> {
  let runtime = runtimes.get(key) as ChatRuntime<TMessage> | undefined;
  if (!runtime) {
    runtime = new ChatRuntime<TMessage>();
    runtimes.set(key, runtime);
  }
  return runtime;
}

export function clearChatRuntimesForUser(userId?: number | null): void {
  const suffix = userId ?? "guest";
  ["shop", "staff", "merchant"].forEach((scope) => {
    const key = `${scope}:${suffix}`;
    const runtime = runtimes.get(key) as ChatRuntime<unknown> | undefined;
    runtime?.reset();
    runtimes.delete(key);
  });
}

export function useChatRuntime<TMessage>(key: string) {
  const runtime = getChatRuntime<TMessage>(key);
  const state = useSyncExternalStore(
    runtime.subscribe,
    runtime.getSnapshot,
    runtime.getSnapshot,
  );
  return {
    runtime,
    activeId: state.activeId,
    messageStores: state.messageStores,
    streamingKeys: state.streamingKeys,
    setActiveId: runtime.setActiveId,
    setMessageStores: runtime.setMessageStores,
    setStreamingKeys: runtime.setStreamingKeys,
  };
}
