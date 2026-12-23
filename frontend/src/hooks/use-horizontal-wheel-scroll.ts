import { useEffect, type RefObject } from "react";

const SCROLL_FACTOR = 1.15;
const SCROLL_EASE = 0.22;
const MIN_SCROLL_STEP = 0.5;

export function useHorizontalWheelScroll<T extends HTMLElement>(
  ref: RefObject<T | null>,
  enabled = true,
) {
  useEffect(() => {
    const container = ref.current;
    if (!container || !enabled) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let target = container.scrollLeft;
    let frame = 0;
    let animating = false;

    const maxScroll = () => Math.max(0, container.scrollWidth - container.clientWidth);

    const cancelAnimation = () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
      animating = false;
      target = container.scrollLeft;
    };

    const step = () => {
      frame = 0;
      target = Math.max(0, Math.min(maxScroll(), target));
      const distance = target - container.scrollLeft;
      if (Math.abs(distance) < MIN_SCROLL_STEP) {
        container.scrollLeft = target;
        animating = false;
        return;
      }
      container.scrollLeft += distance * SCROLL_EASE;
      frame = window.requestAnimationFrame(step);
    };

    const handleWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return;
      const limit = maxScroll();
      if (limit <= 0) return;

      const useVertical = Math.abs(event.deltaY) >= Math.abs(event.deltaX);
      const rawDelta = useVertical ? event.deltaY : event.deltaX;
      if (rawDelta === 0) return;

      const unit =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? 16
          : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
            ? container.clientWidth
            : 1;
      event.preventDefault();

      if (!animating) target = container.scrollLeft;
      target = Math.max(0, Math.min(limit, target + rawDelta * unit * SCROLL_FACTOR));

      if (reduceMotion.matches) {
        cancelAnimation();
        container.scrollLeft = target;
        return;
      }

      animating = true;
      if (!frame) frame = window.requestAnimationFrame(step);
    };

    container.addEventListener("wheel", handleWheel, { passive: false });
    container.addEventListener("pointerdown", cancelAnimation);
    return () => {
      container.removeEventListener("wheel", handleWheel);
      container.removeEventListener("pointerdown", cancelAnimation);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [enabled, ref]);
}
