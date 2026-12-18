import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  notifyMascotModelSwitch,
  setMascotModel as publishMascotModel,
} from "@/lib/mascot-model";
import { runWithThemeTransition } from "@/lib/theme-transition";
import { useThemeStore } from "@/stores/theme";
import { useUiStore } from "@/stores/ui";
import "./flower-mascot.css";

interface Live2DCoreModel {
  _partIds: string[];
  _partOpacities: number[];
}

interface Live2DModel {
  width: number;
  height: number;
  x: number;
  y: number;
  scale: { set: (value: number) => void };
  anchor: { set: (x: number, y: number) => void };
  internalModel: {
    settings: { name: string };
    coreModel: Live2DCoreModel;
    on: (event: string, handler: (...args: unknown[]) => void) => void;
    motionManager: {
      state: { currentGroup?: string };
      once: (event: "motionFinish", handler: () => void) => void;
    };
  };
  motion: (group: string) => void;
  expression: () => void;
  on: (event: string, handler: (...args: unknown[]) => void) => void;
  once: (event: "load", handler: () => void) => void;
  destroy: () => void;
}

interface PixiStageChild {
  destroy: () => void;
}

interface PixiApplication {
  stage: {
    addChild: (child: Live2DModel) => void;
    removeChildren: () => PixiStageChild[];
  };
  renderer: {
    resize: (width: number, height: number) => void;
  };
  destroy: (
    removeView?: boolean,
    stageOptions?: {
      children?: boolean;
      texture?: boolean;
      baseTexture?: boolean;
    },
  ) => void;
}

interface PixiNamespace {
  Application: new (options: {
    view: HTMLCanvasElement;
    width: number;
    height: number;
    transparent: boolean;
    autoStart: boolean;
    antialias: boolean;
    autoDensity: boolean;
  }) => PixiApplication;
  live2d: {
    Live2DModel: {
      fromSync: (
        source: string,
        options?: {
          onLoad?: (model: Live2DModel) => void;
          onError?: (error: unknown) => void;
        },
      ) => Live2DModel;
    };
  };
}

interface PioCustomRule {
  selector: string;
  text?: string;
  type?: string;
}

interface PioConfig {
  mode: "fixed";
  hidden: boolean;
  startHidden: boolean;
  initialModel: number;
  content: {
    link: string;
    welcome: string[];
    touch: string;
    skin: Array<string | string[]>;
    custom: PioCustomRule[];
    home?: string;
    close?: string;
    info?: string;
    nightTip?: string;
  };
  night: string;
  model: string[];
  tips: boolean;
  onModelLoad: (model: Live2DModel) => void;
  onModelChange?: (index: number) => void;
  onHiddenChange?: (hidden: boolean) => void;
  onHome?: () => void;
}

interface PioInstance {
  model?: Live2DModel;
  modules: {
    render: (text: string | string[]) => void;
    rand: <T>(items: T[]) => T;
  };
  setModel?: (index: number) => void;
  show?: () => void;
  hide?: () => void;
}

interface TweenLiteLike {
  to: (target: object, duration: number, vars: Record<string, number>) => void;
}

type LoadLive2D = (
  canvasId: string,
  source: string,
  onLoad: (model: Live2DModel) => void,
) => Live2DModel;

interface TouchAction {
  text?: string;
  motion?: string;
  from?: Record<string, number>;
  to?: Record<string, number>;
}

declare global {
  interface Window {
    PIXI?: PixiNamespace;
    Paul_Pio?: new (config: PioConfig) => PioInstance;
    TweenLite?: TweenLiteLike;
    loadlive2d?: LoadLive2D;
    toggleNightMode?: () => void;
  }
}

const DIANA_ACTIONS: TouchAction[] = [
  { text: "今天新到的洋桔梗，要不要看看？", motion: "Tap生气 -领结" },
  { text: "挑花不用急，慢慢选最合心意的。", motion: "Tap= =  左蝴蝶结" },
  { text: "呜呜……这束花太好看了，舍不得包起来。", motion: "Tap哭 -眼角" },
  { text: "要帮你搭一束温柔色系的花吗？", motion: "Tap害羞-中间刘海" },
  { text: "抱一抱这束花，心情也会变好~", motion: "Tap抱阿草-左手" },
  { text: "别再戳啦，花瓣要掉下来啦！", motion: "Tap摇头- 身体" },
  { text: "今天的玫瑰香得刚刚好。", motion: "Tap耳朵-发卡" },
  { text: "夜深了，花也要休息啦，晚安。", motion: "Leave" },
  { text: "康乃馨很适合表达感谢，暖暖的。", motion: "Tap右头发" },
];

const AVA_ACTIONS: TouchAction[] = [
  { text: "鲜花到手先斜剪根部，能多开两天。", motion: "Tap右手" },
  {
    text: "每束花都该配一张手写小卡片。",
    motion: "Tap胸口项链",
    from: { Part12: 1 },
    to: { Part12: 0 },
  },
  {
    text: "送花前，记得先问问对方喜欢什么颜色。",
    motion: "Tap中间刘海",
    from: { Part12: 1 },
    to: { Part12: 0 },
  },
  {
    text: "这枝花苞再养两天就会开啦。",
    motion: "Tap右眼",
    from: { Part16: 1 },
    to: { Part16: 0 },
  },
  { text: "花材要轻拿轻放，别碰伤了花瓣。", motion: "Tap嘴" },
  { text: "换水时加一点保鲜剂，花期会更久。", motion: "Tap脖子" },
];

const AVA_HIDDEN_PARTS = [
  "Part5",
  "neko",
  "game",
  "Part15",
  "Part21",
  "Part22",
  "Part",
  "Part16",
  "Part12",
  "Part26",
];

const ASSET_BASE = import.meta.env.BASE_URL.replace(/\/?$/, "/");
const VENDOR_BASE = `${ASSET_BASE}live2d/vendor`;
const MODEL_URLS = [
  `${ASSET_BASE}live2d/Diana/Diana.model3.json`,
  `${ASSET_BASE}live2d/Ava/Ava.model3.json`,
];
const WELCOME_LINES = [
  "欢迎来到花屿，今天想带一束什么花回家？",
  "挑花、包花、送花，交给我就好~",
  "新到的鲜花已经醒好水啦，慢慢看。",
];
const MASCOT_LEFT_GAP = 14;
const MASCOT_BOTTOM_KEY = "flower.mascot.bottom";
const MODEL_LEAVE_MS = 520;
const MODEL_ENTER_MS = 680;
const MODEL_LOAD_TIMEOUT_MS = 2500;
const AVATAR_LEAVE_MS = 520;
const AVATAR_ENTER_MS = 680;

function readStoredMascotBottom(): number | null {
  try {
    const raw = window.localStorage.getItem(MASCOT_BOTTOM_KEY);
    if (raw === null) return null;
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

const scriptCache = new Map<string, Promise<void>>();

function loadScript(src: string): Promise<void> {
  const cached = scriptCache.get(src);
  if (cached) return cached;

  const existing = document.querySelector<HTMLScriptElement>(
    `script[data-flower-mascot="${src}"]`,
  );
  if (existing) {
    const resolved = Promise.resolve();
    scriptCache.set(src, resolved);
    return resolved;
  }

  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = false;
    script.dataset.flowerMascot = src;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      scriptCache.delete(src);
      reject(new Error(`Failed to load ${src}`));
    };
    document.head.appendChild(script);
  });

  scriptCache.set(src, promise);
  return promise;
}

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function FlowerMascot({
  topLayout = false,
  visible = true,
}: {
  topLayout?: boolean;
  visible?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const visibleRef = useRef(visible);
  const topLayoutRef = useRef(topLayout);
  const pioRef = useRef<PioInstance | null>(null);
  const activeModelRef = useRef<"Diana" | "Ava">("Diana");
  const leftRef = useRef(0);
  const bottomRef = useRef(0);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  const [mascotReady, setMascotReady] = useState(false);
  const modelSwitchRef = useRef<{
    phase: "idle" | "leaving" | "loading" | "entering";
    timer: number | null;
  }>({ phase: "idle", timer: null });
  const navLayout = useUiStore((state) => state.navLayout);
  const sidebarPinned = useUiStore((state) => state.sidebarPinned);
  const mascotModel = useUiStore((state) => state.mascotModel);
  const mascotCollapsed = useUiStore((state) => state.mascotCollapsed);
  const authMascotModel = useUiStore((state) => state.authMascotModel);
  const authMascotCollapsed = useUiStore((state) => state.authMascotCollapsed);
  const effectiveModel = topLayout ? authMascotModel : mascotModel;
  const effectiveCollapsed = topLayout ? authMascotCollapsed : mascotCollapsed;

  useEffect(() => {
    navigateRef.current = navigate;
  }, [navigate]);

  useLayoutEffect(() => {
    topLayoutRef.current = topLayout;
  }, [topLayout]);

  useEffect(() => {
    if (!mascotReady || !pioRef.current) return;
    if (activeModelRef.current === effectiveModel) return;
    pioRef.current.setModel?.(effectiveModel === "Ava" ? 1 : 0);
  }, [effectiveModel, mascotReady]);

  useEffect(() => {
    if (!mascotReady || !pioRef.current) return;
    if (effectiveCollapsed) pioRef.current.hide?.();
    else pioRef.current.show?.();
  }, [effectiveCollapsed, mascotReady]);

  useEffect(() => {
    visibleRef.current = visible;
    const container = containerRef.current;
    if (!container) return;
    if (!visible) {
      const height = Math.max(container.offsetHeight, 240);
      const exit = Math.max(
        0,
        Math.round(bottomRef.current + height) + 16,
      );
      container.style.setProperty("--mascot-exit", `${exit}px`);
    }
    container.classList.toggle("mascot-hidden", !visible);
    container.toggleAttribute("inert", !visible);
    if (visible) container.removeAttribute("aria-hidden");
    else container.setAttribute("aria-hidden", "true");
  }, [visible]);

  useEffect(() => {
    const applyLeft = (offset: number) => {
      leftRef.current = offset;
      const container = containerRef.current;
      if (container) {
        container.style.left = `${offset}px`;
        container.classList.toggle(
          "top-layout",
          topLayout || navLayout === "top",
        );
      }
    };

    const readOffset = () => {
      if (topLayout) return 0;
      if (window.innerWidth < 768 || navLayout !== "sidebar") return 0;
      const sidebar = document.querySelector<HTMLElement>(
        'aside[aria-label="侧栏"]',
      );
      if (sidebar) {
        return Math.max(
          0,
          Math.round(sidebar.getBoundingClientRect().width) - MASCOT_LEFT_GAP,
        );
      }
      return sidebarPinned ? 248 - MASCOT_LEFT_GAP : 64 - MASCOT_LEFT_GAP;
    };

    const updateLeft = () => applyLeft(readOffset());

    updateLeft();
    window.addEventListener("resize", updateLeft);

    const sidebar = document.querySelector<HTMLElement>(
      'aside[aria-label="侧栏"]',
    );
    const observer =
      sidebar && typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(updateLeft)
        : null;
    if (sidebar && observer) {
      observer.observe(sidebar);
    }

    const styleObserver =
      sidebar && typeof MutationObserver !== "undefined"
        ? new MutationObserver(updateLeft)
        : null;
    if (sidebar && styleObserver) {
      styleObserver.observe(sidebar, {
        attributes: true,
        attributeFilter: ["style"],
      });
    }

    return () => {
      window.removeEventListener("resize", updateLeft);
      observer?.disconnect();
      styleObserver?.disconnect();
    };
  }, [navLayout, sidebarPinned, topLayout]);

  useEffect(() => {
    let disposed = false;
    let app: PixiApplication | null = null;
    let pio: PioInstance | null = null;
    let loadToken = 0;
    let toggleNightMode: (() => void) | null = null;
    let loadlive2d: LoadLive2D | null = null;

    const boot = async () => {
      try {
        await Promise.all([
          loadScript(`${VENDOR_BASE}/live2dcubismcore.min.js`),
          loadScript(`${VENDOR_BASE}/pixi.min.js`),
          loadScript(`${VENDOR_BASE}/TweenLite.js`),
        ]);
        await loadScript(`${VENDOR_BASE}/cubism4.min.js`);
        await loadScript(`${VENDOR_BASE}/pio.js`);
        if (disposed) return;

        const initialModel =
          (topLayoutRef.current
            ? useUiStore.getState().authMascotModel
            : useUiStore.getState().mascotModel) === "Ava"
            ? "Ava"
            : "Diana";
        const initialCollapsed = Boolean(
          topLayoutRef.current
            ? useUiStore.getState().authMascotCollapsed
            : useUiStore.getState().mascotCollapsed,
        );
        activeModelRef.current = initialModel;
        try {
          window.localStorage.setItem("posterGirl", "1");
        } catch {
          // Ignore storage failures; the server preference remains authoritative.
        }

        const container = document.createElement("div");
        container.className = "pio-container left";
        container.id = "pio-container";
        container.dataset.model = initialModel;
        container.style.left = `${leftRef.current}px`;
        container.classList.toggle(
          "top-layout",
          topLayoutRef.current || useUiStore.getState().navLayout === "top",
        );
        container.classList.toggle("mascot-hidden", !visibleRef.current);
        container.toggleAttribute("inert", !visibleRef.current);
        if (!visibleRef.current) container.setAttribute("aria-hidden", "true");

        const menu = document.createElement("div");
        menu.className = "pio-action";
        const canvas = document.createElement("canvas");
        canvas.id = "pio";
        container.append(menu, canvas);
        document.body.appendChild(container);
        containerRef.current = container;

        const storedBottom = readStoredMascotBottom();
        const clampBottom = (value: number) => {
          const height = container.getBoundingClientRect().height;
          const max = Math.max(0, window.innerHeight - height);
          return Math.min(max, Math.max(0, Math.round(value)));
        };
        if (storedBottom === null) {
          const cssBottom = Number.parseFloat(
            window.getComputedStyle(container).bottom,
          );
          bottomRef.current = Number.isFinite(cssBottom) ? cssBottom : 0;
        } else {
          bottomRef.current = clampBottom(storedBottom);
        }
        container.style.bottom = `${bottomRef.current}px`;
        if (!visibleRef.current) {
          const height = Math.max(container.offsetHeight, 240);
          const exit = Math.max(
            0,
            Math.round(bottomRef.current + height) + 16,
          );
          container.style.setProperty("--mascot-exit", `${exit}px`);
        }

        const applyBottom = (value: number) => {
          const next = clampBottom(value);
          bottomRef.current = next;
          container.style.bottom = `${next}px`;
        };

        let dragState: {
          pointerId: number;
          startY: number;
          startBottom: number;
          moved: boolean;
        } | null = null;
        let clearClickBlocker: (() => void) | null = null;
        let avatarSwitching = false;
        const avatarTimers: number[] = [];

        const blockNextClick = () => {
          clearClickBlocker?.();
          let timer = 0;
          const cleanup = () => {
            window.clearTimeout(timer);
            window.removeEventListener("click", block, true);
            clearClickBlocker = null;
          };
          const block = (event: MouseEvent) => {
            event.preventDefault();
            event.stopPropagation();
            cleanup();
          };
          clearClickBlocker = cleanup;
          window.addEventListener("click", block, true);
          timer = window.setTimeout(cleanup, 300);
        };

        const onPointerMove = (event: PointerEvent) => {
          if (!dragState || event.pointerId !== dragState.pointerId) return;
          const delta = event.clientY - dragState.startY;
          if (!dragState.moved && Math.abs(delta) < 4) return;
          if (!dragState.moved) {
            dragState.moved = true;
            container.classList.add("active");
          }
          event.preventDefault();
          applyBottom(dragState.startBottom - delta);
        };

        const onPointerEnd = (event: PointerEvent) => {
          if (!dragState || event.pointerId !== dragState.pointerId) return;
          const moved = dragState.moved;
          dragState = null;
          container.classList.remove("active");
          window.removeEventListener("pointermove", onPointerMove);
          window.removeEventListener("pointerup", onPointerEnd);
          window.removeEventListener("pointercancel", onPointerEnd);
          if (moved) {
            blockNextClick();
            try {
              window.localStorage.setItem(
                MASCOT_BOTTOM_KEY,
                String(Math.round(bottomRef.current)),
              );
            } catch {
              return;
            }
          }
        };

        const onPointerDown = (event: PointerEvent) => {
          if (dragState) return;
          if (event.pointerType === "mouse" && event.button !== 0) return;
          const target = event.target;
          if (!(target instanceof Element)) return;
          if (target.closest(".pio-action, .pio-dialog")) return;
          dragState = {
            pointerId: event.pointerId,
            startY: event.clientY,
            startBottom: bottomRef.current,
            moved: false,
          };
          window.addEventListener("pointermove", onPointerMove, {
            passive: false,
          });
          window.addEventListener("pointerup", onPointerEnd);
          window.addEventListener("pointercancel", onPointerEnd);
        };

        const onResize = () => {
          const next = clampBottom(bottomRef.current);
          if (next !== bottomRef.current) {
            bottomRef.current = next;
            container.style.bottom = `${next}px`;
          }
        };

        container.addEventListener("pointerdown", onPointerDown);
        window.addEventListener("resize", onResize);
        dragCleanupRef.current = () => {
          container.removeEventListener("pointerdown", onPointerDown);
          window.removeEventListener("resize", onResize);
          window.removeEventListener("pointermove", onPointerMove);
          window.removeEventListener("pointerup", onPointerEnd);
          window.removeEventListener("pointercancel", onPointerEnd);
          clearClickBlocker?.();
          clearClickBlocker = null;
          container.classList.remove("active");
        };

        const pixi = window.PIXI;
        if (!pixi?.live2d) {
          throw new Error("PIXI Live2D runtime is unavailable");
        }

        app = new pixi.Application({
          view: canvas,
          width: 600,
          height: 600,
          transparent: true,
          autoStart: true,
          antialias: true,
          autoDensity: false,
        });

        let modelSwitchCanvas: HTMLCanvasElement | null = null;
        let modelRestY = 8;
        let modelExitY = 8;
        let modelLeaveAnimation: Animation | null = null;
        let modelEnterAnimation: Animation | null = null;

        const readCanvasRestY = (target: HTMLCanvasElement) => {
          const transform = window.getComputedStyle(target).transform;
          if (!transform || transform === "none") return 8;
          try {
            return new DOMMatrixReadOnly(transform).m42;
          } catch {
            return 8;
          }
        };

        const cancelModelAnimations = () => {
          modelLeaveAnimation?.cancel();
          modelLeaveAnimation = null;
          modelEnterAnimation?.cancel();
          modelEnterAnimation = null;
          modelSwitchCanvas = null;
        };

        const playModelEnter = () => {
          if (disposed) return;
          if (modelSwitchRef.current.timer !== null) {
            window.clearTimeout(modelSwitchRef.current.timer);
            modelSwitchRef.current.timer = null;
          }
          const activeCanvas =
            modelSwitchCanvas ??
            container.querySelector<HTMLCanvasElement>("#pio");
          const fromY = modelExitY;
          const toY = modelRestY;

          const complete = (animation?: Animation) => {
            if (disposed) return;
            if (modelSwitchRef.current.phase !== "entering") return;
            if (modelSwitchRef.current.timer !== null) {
              window.clearTimeout(modelSwitchRef.current.timer);
              modelSwitchRef.current.timer = null;
            }
            animation?.cancel();
            modelLeaveAnimation?.cancel();
            modelLeaveAnimation = null;
            if (modelEnterAnimation === animation) {
              modelEnterAnimation = null;
            }
            modelSwitchCanvas = null;
            container.classList.remove("model-enter-prep", "model-entering");
            modelSwitchRef.current = { phase: "idle", timer: null };
          };

          container.classList.remove("model-enter-prep");
          modelSwitchRef.current = { phase: "entering", timer: null };

          if (!activeCanvas || typeof activeCanvas.animate !== "function") {
            cancelModelAnimations();
            complete();
            return;
          }

          container.classList.add("model-entering");
          modelEnterAnimation?.cancel();
          const animation = activeCanvas.animate(
            [
              { transform: `translateY(${fromY}px)` },
              { transform: `translateY(${toY}px)` },
            ],
            {
              duration: MODEL_ENTER_MS,
              easing: "cubic-bezier(0.33, 1, 0.68, 1)",
              fill: "forwards",
            },
          );
          modelEnterAnimation = animation;

          let finished = false;
          const finish = () => {
            if (finished) return;
            finished = true;
            complete(animation);
          };
          animation.finished.then(finish).catch(() => {});
          modelSwitchRef.current.timer = window.setTimeout(
            finish,
            MODEL_ENTER_MS + 100,
          );
        };

        const handleModelLoad = (
          loaded: Live2DModel,
          activeConfig: PioConfig,
        ) => {
          if (disposed) return;
          const host = containerRef.current;
          if (!host) return;

          const activeCanvas = host.querySelector<HTMLCanvasElement>("#pio");
          const modelName = loaded.internalModel.settings.name;
          const coreModel = loaded.internalModel.coreModel;
          const motionManager = loaded.internalModel.motionManager;

          const playAction = (action: TouchAction) => {
            if (action.text) pio?.modules.render(action.text);
            if (action.motion) loaded.motion(action.motion);

            if (action.from && action.to) {
              Object.keys(action.from).forEach((partId) => {
                const partIndex = coreModel._partIds.indexOf(partId);
                if (partIndex < 0) return;
                window.TweenLite?.to(coreModel._partOpacities, 0.6, {
                  [partIndex]: action.from?.[partId] ?? 0,
                });
              });

              motionManager.once("motionFinish", () => {
                Object.keys(action.to ?? {}).forEach((partId) => {
                  const partIndex = coreModel._partIds.indexOf(partId);
                  if (partIndex < 0) return;
                  window.TweenLite?.to(coreModel._partOpacities, 0.6, {
                    [partIndex]: action.to?.[partId] ?? 0,
                  });
                });
              });
            }
          };

          let touchList: TouchAction[] = [];

          if (activeCanvas) {
            activeCanvas.onclick = () => {
              if (motionManager.state.currentGroup !== "Idle") return;
              if (!touchList.length) return;
              playAction(
                pio?.modules.rand(touchList) ?? pick(touchList),
              );
            };
          }

          const resolvedModel = modelName === "Ava" ? "Ava" : "Diana";
          activeModelRef.current = resolvedModel;
          if (modelSwitchRef.current.phase === "loading") {
            if (topLayoutRef.current) {
              useUiStore.getState().setAuthMascotModel(resolvedModel);
            } else {
              useUiStore.getState().setMascotModel(resolvedModel);
            }
          }
          publishMascotModel(resolvedModel);

          if (resolvedModel === "Diana") {
            host.dataset.model = "Diana";
            activeConfig.content.skin[1] =
              "我是花屿店长小屿，今天的花都很新鲜~";
            playAction({ motion: "Tap抱阿草-左手" });
            touchList = DIANA_ACTIONS;
          } else {
            host.dataset.model = "Ava";
            activeConfig.content.skin[1] =
              "我是花艺师花铃，帮你把心意包进花里~";
            playAction({ motion: "Tap胸口项链" });
            touchList = AVA_ACTIONS;

            const hiddenIndexes = AVA_HIDDEN_PARTS.map((partId) =>
              coreModel._partIds.indexOf(partId),
            ).filter((index) => index >= 0);
            const enforceHiddenParts = () => {
              hiddenIndexes.forEach((index) => {
                coreModel._partOpacities[index] = 0;
              });
            };
            loaded.internalModel.on("beforeModelUpdate", enforceHiddenParts);
            enforceHiddenParts();
          }

          if (modelSwitchRef.current.phase === "loading") {
            playModelEnter();
          }

          setMascotReady(true);
        };

        const config: PioConfig = {
          mode: "fixed",
          hidden: true,
          startHidden: initialCollapsed,
          initialModel: initialModel === "Ava" ? 1 : 0,
          content: {
            link: "/products",
            welcome: WELCOME_LINES,
            touch: "",
            home: "回到花屿首页",
            close: "我先去照看花材啦，下次见~",
            info: "想看看花屿今天上新了什么花吗？",
            nightTip: "夜深了，切换夜间模式赏花更舒服~",
            skin: ["想认识另一位花艺伙伴吗？", "我是花屿的小助手~"],
            custom: [],
          },
          night: "toggleNightMode()",
          model: MODEL_URLS,
          tips: false,
          onModelLoad: (model) => handleModelLoad(model, config),
          onHiddenChange: (hidden) => {
            if (topLayoutRef.current) {
              useUiStore.getState().setAuthMascotCollapsed(hidden);
            } else {
              useUiStore.getState().setMascotCollapsed(hidden);
            }
          },
          onHome: () => navigateRef.current("/"),
        };

        toggleNightMode = () => {
          const dark = document.documentElement.classList.contains("dark");
          runWithThemeTransition(() => {
            useThemeStore.getState().set({
              mode: dark ? "light" : "dark",
            });
          });
        };
        window.toggleNightMode = toggleNightMode;

        loadlive2d = (canvasId, source, onLoad) => {
          const targetCanvas =
            document.getElementById(canvasId);
          if (
            !(targetCanvas instanceof HTMLCanvasElement) ||
            !app
          ) {
            throw new Error("Live2D canvas is unavailable");
          }

          const live2d = window.PIXI?.live2d;
          if (!live2d) {
            throw new Error("Live2D runtime is unavailable");
          }

          const application = app;
          const requestId = ++loadToken;
          application.stage.removeChildren().forEach((child) => {
            try {
              child.destroy();
            } catch {
              return;
            }
          });

          const model = live2d.Live2DModel.fromSync(source, {
            onError: (error) => {
              if (disposed || requestId !== loadToken) return;
              console.error("[FlowerMascot] Live2D model failed", error);
            },
          });

          model.once("load", () => {
            if (disposed || requestId !== loadToken) {
              try {
                model.destroy();
              } catch {
                return;
              }
              return;
            }

            const isAva = model.internalModel.settings.name === "Ava";
            const width = Math.max(
              1,
              Math.round(model.width * (isAva ? 1.2 : 1)),
            );
            const height = Math.max(1, Math.round(model.height));

            model.anchor.set(0, 0);
            model.scale.set(1);
            model.x = 0;
            model.y = 0;
            application.stage.addChild(model);
            targetCanvas.width = width;
            targetCanvas.height = height;
            application.renderer.resize(width, height);
            targetCanvas.style.width = "";
            targetCanvas.style.height = "";

            model.on("hit", (hitAreas) => {
              const areas = hitAreas as string[];
              if (areas.includes("Head") || areas.includes("head")) {
                model.expression();
              } else if (
                areas.includes("Body") ||
                areas.includes("body")
              ) {
                model.motion("Tap");
              }
            });

            onLoad(model);
          });

          return model;
        };
        window.loadlive2d = loadlive2d;

        const Pio = window.Paul_Pio;
        if (!Pio) {
          throw new Error("Pio runtime is unavailable");
        }
        pio = new Pio(config);
        pioRef.current = pio;

        const originalSetModel = pio.setModel?.bind(pio);
        const originalShow = pio.show?.bind(pio);
        const originalHide = pio.hide?.bind(pio);

        let avatarLeaveAnimation: Animation | null = null;
        let avatarEnterAnimation: Animation | null = null;

        const cancelAvatarAnimations = () => {
          avatarLeaveAnimation?.cancel();
          avatarLeaveAnimation = null;
          avatarEnterAnimation?.cancel();
          avatarEnterAnimation = null;
        };

        const finishAvatarSwitch = () => {
          if (disposed) return;
          avatarEnterAnimation?.cancel();
          avatarEnterAnimation = null;
          container.classList.remove("avatar-switching");
          avatarSwitching = false;
        };

        const avatarExitX = (target: HTMLElement) => {
          const rect = target.getBoundingClientRect();
          return -(rect.right + 24);
        };

        const playAvatarLeave = (
          target: HTMLElement,
          endTransform: string,
          after: () => void,
        ) => {
          const computed = window.getComputedStyle(target).transform;
          const startTransform =
            computed && computed !== "none"
              ? computed
              : "translateX(0px)";
          let finished = false;
          let timer = 0;
          let animation: Animation | null = null;
          const complete = () => {
            if (finished || disposed) return;
            finished = true;
            window.clearTimeout(timer);
            if (avatarLeaveAnimation === animation) {
              avatarLeaveAnimation = null;
            }
            after();
            animation?.cancel();
          };
          if (typeof target.animate !== "function") {
            complete();
            return;
          }
          animation = target.animate(
            [{ transform: startTransform }, { transform: endTransform }],
            {
              duration: AVATAR_LEAVE_MS,
              easing: "cubic-bezier(0.55, 0, 0.45, 1)",
              fill: "forwards",
            },
          );
          avatarLeaveAnimation = animation;
          animation.finished.then(complete).catch(() => {});
          timer = window.setTimeout(complete, AVATAR_LEAVE_MS + 80);
          avatarTimers.push(timer);
        };

        const playAvatarEnter = (
          target: HTMLElement,
          fromTransform: string,
          toTransform: string,
          after: () => void,
        ) => {
          let finished = false;
          let timer = 0;
          let animation: Animation | null = null;
          const complete = () => {
            if (finished || disposed) return;
            finished = true;
            window.clearTimeout(timer);
            animation?.cancel();
            if (avatarEnterAnimation === animation) {
              avatarEnterAnimation = null;
            }
            after();
          };
          if (typeof target.animate !== "function") {
            complete();
            return;
          }
          animation = target.animate(
            [{ transform: fromTransform }, { transform: toTransform }],
            {
              duration: AVATAR_ENTER_MS,
              easing: "cubic-bezier(0.33, 1, 0.68, 1)",
              fill: "both",
            },
          );
          avatarEnterAnimation = animation;
          animation.finished.then(complete).catch(() => {});
          timer = window.setTimeout(complete, AVATAR_ENTER_MS + 80);
          avatarTimers.push(timer);
        };

        const animateToHidden = () => {
          if (
            disposed ||
            avatarSwitching ||
            container.classList.contains("hidden") ||
            !originalHide
          ) {
            return;
          }
          const canvas = container.querySelector<HTMLCanvasElement>("#pio");
          if (!canvas) {
            originalHide();
            return;
          }
          avatarSwitching = true;
          container.classList.add("avatar-switching");
          const restY = readCanvasRestY(canvas);
          const exitX = avatarExitX(canvas);
          playAvatarLeave(
            canvas,
            `translate(${exitX}px, ${restY}px)`,
            () => {
              if (disposed) return;
              originalHide();
              const avatar =
                container.querySelector<HTMLElement>(".pio-show");
              if (!avatar) {
                finishAvatarSwitch();
                return;
              }
              const enterX = avatarExitX(avatar);
              playAvatarEnter(
                avatar,
                `translateX(${enterX}px)`,
                "translateX(0px)",
                finishAvatarSwitch,
              );
            },
          );
        };

        const animateToVisible = () => {
          if (
            disposed ||
            avatarSwitching ||
            !container.classList.contains("hidden") ||
            !originalShow
          ) {
            return;
          }
          const avatar = container.querySelector<HTMLElement>(".pio-show");
          if (!avatar) {
            originalShow();
            return;
          }
          avatarSwitching = true;
          container.classList.add("avatar-switching");
          const exitX = avatarExitX(avatar);
          playAvatarLeave(avatar, `translateX(${exitX}px)`, () => {
            if (disposed) return;
            originalShow();
            const canvas = container.querySelector<HTMLCanvasElement>("#pio");
            if (!canvas) {
              finishAvatarSwitch();
              return;
            }
            const enterX = avatarExitX(canvas);
            const restY = readCanvasRestY(canvas);
            playAvatarEnter(
              canvas,
              `translate(${enterX}px, ${restY}px)`,
              `translate(0px, ${restY}px)`,
              finishAvatarSwitch,
            );
          });
        };

        if (originalShow) {
          pio.show = () => {
            if (container.classList.contains("hidden")) animateToVisible();
          };
        }
        if (originalHide) {
          pio.hide = () => {
            if (!container.classList.contains("hidden")) animateToHidden();
          };
        }
        const runModelSwitch = (index: number) => {
          if (disposed || avatarSwitching || !originalSetModel) return;
          const targetModel = index === 1 ? "Ava" : "Diana";
          if (activeModelRef.current === targetModel) return;
          if (modelSwitchRef.current.phase !== "idle") return;
          if (modelSwitchRef.current.timer !== null) {
            window.clearTimeout(modelSwitchRef.current.timer);
            modelSwitchRef.current.timer = null;
          }
          const switchCanvas =
            container.querySelector<HTMLCanvasElement>("#pio");
          if (!switchCanvas) return;

          const restY = readCanvasRestY(switchCanvas);
          const rect = switchCanvas.getBoundingClientRect();
          const exitY = restY + Math.max(0, window.innerHeight - rect.top + 24);
          modelSwitchCanvas = switchCanvas;
          modelRestY = restY;
          modelExitY = exitY;
          modelSwitchRef.current = { phase: "leaving", timer: null };
          container.classList.add("model-leaving");
          notifyMascotModelSwitch(targetModel);

          const beginLoad = () => {
            if (disposed) return;
            if (modelSwitchRef.current.phase !== "leaving") return;
            if (modelSwitchRef.current.timer !== null) {
              window.clearTimeout(modelSwitchRef.current.timer);
              modelSwitchRef.current.timer = null;
            }
            container.classList.remove("model-leaving");
            container.classList.add("model-enter-prep");
            modelSwitchRef.current.phase = "loading";
            modelSwitchRef.current.timer = window.setTimeout(() => {
              if (disposed) return;
              if (modelSwitchRef.current.phase !== "loading") return;
              playModelEnter();
            }, MODEL_LOAD_TIMEOUT_MS);
            originalSetModel(index);
          };

          if (typeof switchCanvas.animate !== "function") {
            beginLoad();
            return;
          }

          modelLeaveAnimation?.cancel();
          const animation = switchCanvas.animate(
            [
              { transform: `translateY(${restY}px)` },
              { transform: `translateY(${exitY}px)` },
            ],
            {
              duration: MODEL_LEAVE_MS,
              easing: "cubic-bezier(0.55, 0, 0.45, 1)",
              fill: "forwards",
            },
          );
          modelLeaveAnimation = animation;

          let finished = false;
          const finish = () => {
            if (finished) return;
            finished = true;
            beginLoad();
          };
          animation.finished.then(finish).catch(() => {});
          modelSwitchRef.current.timer = window.setTimeout(
            finish,
            MODEL_LEAVE_MS + 80,
          );
        };

        if (originalSetModel) {
          pio.setModel = (index: number) => runModelSwitch(index);
        }

        const handleAvatarClickCapture = (event: MouseEvent) => {
          const target = event.target;
          if (!(target instanceof Element)) return;
          const trigger = target.closest(".pio-close, .pio-show");
          if (!trigger) return;
          event.preventDefault();
          event.stopPropagation();
          if (trigger.classList.contains("pio-close")) animateToHidden();
          else animateToVisible();
        };
        container.addEventListener("click", handleAvatarClickCapture, true);

        const handleModelSwitchClickCapture = (event: MouseEvent) => {
          const target = event.target;
          if (!(target instanceof Element)) return;
          if (!target.closest(".pio-action .pio-skin")) return;
          if (disposed || avatarSwitching || modelSwitchRef.current.phase !== "idle") {
            event.preventDefault();
            event.stopPropagation();
          }
        };
        container.addEventListener("click", handleModelSwitchClickCapture, true);

        const previousCleanup = dragCleanupRef.current;
        dragCleanupRef.current = () => {
          previousCleanup?.();
          container.removeEventListener("click", handleAvatarClickCapture, true);
          container.removeEventListener("click", handleModelSwitchClickCapture, true);
          avatarTimers.forEach((timer) => window.clearTimeout(timer));
          avatarTimers.length = 0;
          if (modelSwitchRef.current.timer !== null) {
            window.clearTimeout(modelSwitchRef.current.timer);
          }
          cancelAvatarAnimations();
          cancelModelAnimations();
          modelSwitchRef.current = { phase: "idle", timer: null };
          container.classList.remove(
            "avatar-switching",
            "model-leaving",
            "model-enter-prep",
            "model-entering",
          );
        };
      } catch (error) {
        if (disposed) return;
        console.error("[FlowerMascot] Failed to initialize", error);
        dragCleanupRef.current?.();
        dragCleanupRef.current = null;
        if (containerRef.current) {
          containerRef.current.remove();
          containerRef.current = null;
        }
        if (app) {
          app.destroy(true, { children: true });
          app = null;
        }
        if (window.loadlive2d === loadlive2d) {
          delete window.loadlive2d;
        }
        if (window.toggleNightMode === toggleNightMode) {
          delete window.toggleNightMode;
        }
      }
    };

    void boot();

    return () => {
      disposed = true;
      loadToken += 1;
      dragCleanupRef.current?.();
      dragCleanupRef.current = null;
      if (containerRef.current) {
        containerRef.current.remove();
        containerRef.current = null;
      }
      if (app) {
        app.destroy(true, {
          children: true,
          texture: true,
          baseTexture: true,
        });
        app = null;
      }
      if (window.loadlive2d === loadlive2d) {
        delete window.loadlive2d;
      }
      if (window.toggleNightMode === toggleNightMode) {
        delete window.toggleNightMode;
      }
      pioRef.current = null;
      pio = null;
    };
  }, []);

  return null;
}
