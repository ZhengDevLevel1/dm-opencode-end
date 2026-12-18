import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { cn } from "@/lib/cn";
import { MASCOT_MODEL_SWITCH_EVENT } from "@/lib/mascot-model";
import { useUiStore, type MascotModel } from "@/stores/ui";
import "./back-to-top.css";

const MOBILE_UA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i;
const SCROLL_DURATION = 1000;
const ENDING_DURATION = 1700;
const SHOW_DISTANCE = 20;
const MODEL_SWITCH_SLIDE_MS = 900;
const MODEL_SWITCH_SLIDE_EASING = "cubic-bezier(0.33, 1, 0.68, 1)";

interface ModelSwitchState {
  target: MascotModel;
  animation: Animation | null;
  timer: number | null;
}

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
  const [displayedMascotModel, setDisplayedMascotModel] =
    useState<MascotModel>(resolvedMascotModel);
  const mobileRef = useRef(false);
  const lockRef = useRef(false);
  const shownRef = useRef(false);
  const cancelScrollRef = useRef<(() => void) | null>(null);
  const timersRef = useRef<number[]>([]);
  const rootRef = useRef<HTMLElement | null>(null);
  const displayedModelRef = useRef<MascotModel>(resolvedMascotModel);
  const loadedRef = useRef(loaded);
  const visibleRef = useRef(visible);
  const endingRef = useRef(ending);
  const decorativeRef = useRef(decorative);
  const modelSwitchRef = useRef<ModelSwitchState | null>(null);
  loadedRef.current = loaded;
  visibleRef.current = visible;
  endingRef.current = ending;
  decorativeRef.current = decorative;

  const setRootRef = useCallback((node: HTMLElement | null) => {
    rootRef.current = node;
  }, []);

  const applyDisplayedModel = useCallback((model: MascotModel) => {
    displayedModelRef.current = model;
    if (rootRef.current) {
      rootRef.current.dataset.mascotModel = model;
    }
    setDisplayedMascotModel(model);
  }, []);

  const cancelModelSwitch = useCallback(() => {
    const current = modelSwitchRef.current;
    if (!current) return;
    modelSwitchRef.current = null;
    if (current.timer !== null) window.clearTimeout(current.timer);
    current.animation?.cancel();
  }, []);

  const animateModelSwitch = useCallback(
    (target: MascotModel) => {
      const element = rootRef.current;
      if (modelSwitchRef.current?.target === target) return;
      const startTransform = element
        ? window.getComputedStyle(element).transform
        : "none";
      cancelModelSwitch();
      if (displayedModelRef.current === target) {
        if (element) element.dataset.mascotModel = target;
        return;
      }
      const prefersReducedMotion =
        document.documentElement.classList.contains("reduce-motion") ||
        (typeof window.matchMedia === "function" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      const canAnimate =
        element !== null &&
        typeof element.animate === "function" &&
        !prefersReducedMotion &&
        element.getClientRects().length > 0 &&
        (decorativeRef.current
          ? visibleRef.current
          : visibleRef.current && loadedRef.current && !endingRef.current);
      if (!canAnimate) {
        applyDisplayedModel(target);
        return;
      }

      const distance = element.offsetWidth || 108;
      const start =
        startTransform && startTransform !== "none"
          ? startTransform
          : "translateX(0px)";
      const state: ModelSwitchState = {
        target,
        animation: null,
        timer: null,
      };
      modelSwitchRef.current = state;

      const finishSwitch = () => {
        if (modelSwitchRef.current !== state) return;
        if (state.timer !== null) {
          window.clearTimeout(state.timer);
          state.timer = null;
        }
        state.animation?.cancel();
        modelSwitchRef.current = null;
      };

      const playEnter = () => {
        if (modelSwitchRef.current !== state) return;
        applyDisplayedModel(target);
        let enterAnimation: Animation;
        try {
          enterAnimation = element.animate(
            [
              { transform: `translateX(${distance}px)` },
              { transform: "translateX(0px)" },
            ],
            {
              duration: MODEL_SWITCH_SLIDE_MS,
              easing: MODEL_SWITCH_SLIDE_EASING,
              fill: "forwards",
            },
          );
        } catch {
          finishSwitch();
          return;
        }
        state.animation = enterAnimation;
        let entered = false;
        const finishEnter = () => {
          if (entered || modelSwitchRef.current !== state) return;
          entered = true;
          finishSwitch();
        };
        enterAnimation.finished.then(finishEnter).catch(() => {});
        state.timer = window.setTimeout(
          finishEnter,
          MODEL_SWITCH_SLIDE_MS + 80,
        );
      };

      let leaveAnimation: Animation;
      try {
        leaveAnimation = element.animate(
          [
            { transform: start },
            { transform: `translateX(${distance}px)` },
          ],
          {
            duration: MODEL_SWITCH_SLIDE_MS,
            easing: MODEL_SWITCH_SLIDE_EASING,
            fill: "forwards",
          },
        );
      } catch {
        applyDisplayedModel(target);
        finishSwitch();
        return;
      }
      state.animation = leaveAnimation;
      let left = false;
      const finishLeave = () => {
        if (left || modelSwitchRef.current !== state) return;
        left = true;
        if (state.timer !== null) {
          window.clearTimeout(state.timer);
          state.timer = null;
        }
        leaveAnimation.cancel();
        playEnter();
      };
      leaveAnimation.finished.then(finishLeave).catch(() => {});
      state.timer = window.setTimeout(
        finishLeave,
        MODEL_SWITCH_SLIDE_MS + 80,
      );
    },
    [applyDisplayedModel, cancelModelSwitch],
  );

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
    const handleModelSwitch = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      if (detail === "Diana" || detail === "Ava") {
        animateModelSwitch(detail);
      }
    };
    window.addEventListener(MASCOT_MODEL_SWITCH_EVENT, handleModelSwitch);
    return () =>
      window.removeEventListener(MASCOT_MODEL_SWITCH_EVENT, handleModelSwitch);
  }, [animateModelSwitch]);

  useEffect(() => {
    if (resolvedMascotModel === displayedModelRef.current) return;
    if (modelSwitchRef.current?.target === resolvedMascotModel) return;
    cancelModelSwitch();
    applyDisplayedModel(resolvedMascotModel);
  }, [resolvedMascotModel, applyDisplayedModel, cancelModelSwitch]);

  useEffect(() => {
    if (decorative ? visible : loaded) return;
    const active = modelSwitchRef.current;
    if (!active) return;
    cancelModelSwitch();
    applyDisplayedModel(active.target);
  }, [decorative, loaded, visible, applyDisplayedModel, cancelModelSwitch]);

  useEffect(() => {
    return () => {
      cancelScrollRef.current?.();
      cancelModelSwitch();
      timersRef.current.forEach((timer) => window.clearTimeout(timer));
      timersRef.current = [];
    };
  }, [cancelModelSwitch]);

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    if (!visible || mobileRef.current || lockRef.current) return;
    const main = document.getElementById("main-content");
    if (!main) return;

    const activeSwitch = modelSwitchRef.current;
    if (activeSwitch) {
      cancelModelSwitch();
      applyDisplayedModel(activeSwitch.target);
    }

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
        ref={setRootRef}
        aria-hidden="true"
        data-mascot-model={displayedMascotModel}
        className={cn("back-to-top load decorative", !visible && "is-hidden")}
      />
    );
  }

  return (
    <a
      ref={setRootRef}
      href="#"
      aria-label="返回顶部"
      aria-hidden={!visible || !loaded ? true : undefined}
      tabIndex={visible && loaded && !ending ? undefined : -1}
      data-mascot-model={displayedMascotModel}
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
