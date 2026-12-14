import { useEffect, useRef, useState, type MouseEvent } from "react";
import { cn } from "@/lib/cn";
import { useUiStore, type MascotModel } from "@/stores/ui";
import "./back-to-top.css";

const MOBILE_UA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i;
const SCROLL_DURATION = 800;
const ENDING_DURATION = 1600;
const SHOW_DISTANCE = 400;

function animateScroll(element: HTMLElement, duration: number) {
  let frame = 0;
  const start = element.scrollTop;
  if (start <= 0) return () => {};
  const startedAt = performance.now();
  const step = (now: number) => {
    const progress = Math.min(1, (now - startedAt) / duration);
    const eased = 0.5 - Math.cos(progress * Math.PI) / 2;
    element.scrollTop = start * (1 - eased);
    if (progress < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}

export function BackToTop({
  decorative = false,
  visible = true,
  mascotModel: mascotModelOverride,
}: {
  decorative?: boolean;
  visible?: boolean;
  mascotModel?: MascotModel;
}) {
  const mascotModel = useUiStore((state) => state.mascotModel);
  const resolvedMascotModel = mascotModelOverride ?? mascotModel;
  const [loaded, setLoaded] = useState(false);
  const [ending, setEnding] = useState(false);
  const mobileRef = useRef(false);
  const lockRef = useRef(false);
  const shownRef = useRef(false);
  const cancelScrollRef = useRef<(() => void) | null>(null);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    if (decorative) return;
    mobileRef.current = MOBILE_UA.test(navigator.userAgent);
    if (mobileRef.current) return;
    const main = document.getElementById("main-content");
    if (!main) return;
    const onScroll = () => {
      if (lockRef.current) return;
      const visible = main.scrollTop > SHOW_DISTANCE;
      if (visible !== shownRef.current) {
        shownRef.current = visible;
        setLoaded(visible);
      }
    };
    onScroll();
    main.addEventListener("scroll", onScroll, { passive: true });
    return () => main.removeEventListener("scroll", onScroll);
  }, [decorative]);

  useEffect(() => {
    return () => {
      cancelScrollRef.current?.();
      timersRef.current.forEach((timer) => window.clearTimeout(timer));
      timersRef.current = [];
    };
  }, []);

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    if (!visible || mobileRef.current || lockRef.current) return;
    const main = document.getElementById("main-content");
    if (!main) return;

    lockRef.current = true;
    setEnding(true);
    setLoaded(false);
    shownRef.current = false;
    cancelScrollRef.current?.();
    cancelScrollRef.current = animateScroll(main, SCROLL_DURATION);

    const cancelOnUserScroll = () => cancelScrollRef.current?.();
    main.addEventListener("wheel", cancelOnUserScroll, { passive: true, once: true });
    main.addEventListener("touchstart", cancelOnUserScroll, {
      passive: true,
      once: true,
    });

    timersRef.current.push(
      window.setTimeout(() => {
        main.removeEventListener("wheel", cancelOnUserScroll);
        main.removeEventListener("touchstart", cancelOnUserScroll);
        cancelScrollRef.current = null;
        setEnding(false);
        lockRef.current = false;
        const visible = main.scrollTop > SHOW_DISTANCE;
        shownRef.current = visible;
        setLoaded(visible);
      }, ENDING_DURATION),
    );
  };

  if (decorative) {
    return (
      <div
        aria-hidden="true"
        data-mascot-model={resolvedMascotModel}
        className={cn("back-to-top load decorative", !visible && "is-hidden")}
      />
    );
  }

  return (
    <a
      href="#"
      aria-label="返回顶部"
      aria-hidden={visible ? undefined : true}
      tabIndex={visible ? undefined : -1}
      data-mascot-model={resolvedMascotModel}
      className={cn(
        "back-to-top",
        loaded && "load",
        ending && "ending",
        !visible && "is-hidden",
      )}
      onClick={handleClick}
    />
  );
}
