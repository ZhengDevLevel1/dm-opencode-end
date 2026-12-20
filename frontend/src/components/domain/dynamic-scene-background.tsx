import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import {
  AUTH_AMBIENT_BACKGROUND,
  AUTH_ANIMATED_BACKGROUND_POSTER,
  AUTH_ANIMATED_BACKGROUND_SRC,
} from "@/lib/auth-background";

type NomadicBackgroundWindow = Window & {
  __NOMADIC_BG__?: {
    pointer?: (x?: number, y?: number, down?: boolean) => void;
  };
};

function isInteractiveTarget(target: EventTarget | null) {
  return (
    target instanceof Element &&
    Boolean(
      target.closest(
        "a, button, input, textarea, select, label, form, [role='button'], [contenteditable='true'], [data-auth-panel]",
      ),
    )
  );
}

export function DynamicSceneBackground({
  active = true,
  forwardPointer = false,
  className,
  title = "动态场景背景",
}: {
  active?: boolean;
  forwardPointer?: boolean;
  className?: string;
  title?: string;
}) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const pressedRef = useRef(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!active) return;
    setReady(false);
    setFailed(false);
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as { source?: string; type?: string } | null;
      if (!data || data.source !== "nomadic-tribe-bg") return;
      if (data.type === "ready") setReady(true);
      if (data.type === "error") setFailed(true);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [active]);

  useEffect(() => {
    if (!forwardPointer || !active || failed) return;
    const pointer = (x?: number, y?: number, down?: boolean) => {
      const api = (
        frameRef.current?.contentWindow as NomadicBackgroundWindow | null
      )?.__NOMADIC_BG__;
      if (!api?.pointer) return;
      api.pointer(x, y, down);
    };
    let frame = 0;
    let pendingX = 0;
    let pendingY = 0;
    const cancelPending = () => {
      if (frame === 0) return;
      window.cancelAnimationFrame(frame);
      frame = 0;
    };
    const release = () => {
      if (!pressedRef.current) return;
      cancelPending();
      pressedRef.current = false;
      pointer(undefined, undefined, false);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      pendingX = event.clientX;
      pendingY = event.clientY;
      if (frame !== 0) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        pointer(pendingX, pendingY);
      });
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || isInteractiveTarget(event.target)) return;
      cancelPending();
      pressedRef.current = true;
      pointer(event.clientX, event.clientY, true);
    };
    const onPointerUp = (event: PointerEvent) => {
      if (!pressedRef.current) return;
      cancelPending();
      pressedRef.current = false;
      pointer(event.clientX, event.clientY, false);
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("pointercancel", release);
    window.addEventListener("blur", release);
    return () => {
      cancelPending();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("blur", release);
    };
  }, [forwardPointer, active, failed]);

  return (
    <div
      className={cn("absolute inset-0 overflow-hidden", className)}
      style={{ background: AUTH_AMBIENT_BACKGROUND }}
    >
      <img
        src={AUTH_ANIMATED_BACKGROUND_POSTER}
        alt=""
        className="h-full w-full object-cover"
      />
      {active && !failed ? (
        <iframe
          ref={frameRef}
          src={AUTH_ANIMATED_BACKGROUND_SRC}
          title={title}
          aria-hidden="true"
          tabIndex={-1}
          className={cn(
            "pointer-events-none absolute inset-0 h-full w-full border-0 transition-opacity duration-700",
            ready ? "opacity-100" : "opacity-0",
          )}
        />
      ) : null}
    </div>
  );
}
