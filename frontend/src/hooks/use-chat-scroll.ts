import { useCallback, useLayoutEffect, useRef, useState } from "react";

export interface ChatScrollState {
  canScroll: boolean;
  atTop: boolean;
  atBottom: boolean;
}

interface UseChatScrollOptions {
  conversationKey: string | number | null;
  messageCount: number;
  loading?: boolean;
  sending?: boolean;
}

export function useChatScroll({
  conversationKey,
  messageCount,
  loading = false,
  sending = false,
}: UseChatScrollOptions) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollState, setScrollState] = useState<ChatScrollState>({
    canScroll: false,
    atTop: true,
    atBottom: true,
  });
  const initializedKeyRef = useRef<string | number | null | symbol>(Symbol("uninitialized"));
  const pendingSnapRef = useRef(false);
  const frameRef = useRef<number | null>(null);
  const lastCountRef = useRef(0);

  const updateScrollState = useCallback(() => {
    const element = scrollRef.current;
    if (!element) return;
    const maxScroll = element.scrollHeight - element.clientHeight;
    setScrollState({
      canScroll: maxScroll > 4,
      atTop: element.scrollTop <= 4,
      atBottom: maxScroll - element.scrollTop <= 4,
    });
  }, []);

  const scrollTo = useCallback(
    (position: "top" | "bottom", behavior: ScrollBehavior = "smooth") => {
      const element = scrollRef.current;
      if (!element) return;
      element.scrollTo({
        top: position === "top" ? 0 : element.scrollHeight,
        behavior,
      });
    },
    [],
  );

  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element || loading) return;

    const ready = messageCount > 0;
    if (initializedKeyRef.current !== conversationKey) {
      initializedKeyRef.current = conversationKey;
      pendingSnapRef.current = true;
      lastCountRef.current = 0;
    }

    if (!ready) {
      lastCountRef.current = 0;
      updateScrollState();
      return;
    }

    if (pendingSnapRef.current) {
      const snap = () => {
        const current = scrollRef.current;
        if (!current) return;
        current.scrollTop = current.scrollHeight;
        updateScrollState();
      };
      snap();
      const frame = window.requestAnimationFrame(() => {
        snap();
        frameRef.current = window.requestAnimationFrame(() => {
          snap();
          pendingSnapRef.current = false;
          frameRef.current = null;
        });
      });
      frameRef.current = frame;
      lastCountRef.current = messageCount;
      return () => {
        if (frameRef.current !== null) {
          window.cancelAnimationFrame(frameRef.current);
          frameRef.current = null;
        }
      };
    }

    if (messageCount > lastCountRef.current || sending) {
      element.scrollTo({ top: element.scrollHeight, behavior: "smooth" });
    }
    lastCountRef.current = messageCount;
    updateScrollState();
  }, [conversationKey, loading, messageCount, sending, updateScrollState]);

  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateScrollState);
    observer.observe(element);
    return () => observer.disconnect();
  }, [updateScrollState]);

  return {
    scrollRef,
    scrollState,
    updateScrollState,
    scrollTo,
  };
}
