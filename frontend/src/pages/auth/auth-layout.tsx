import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Flower2, Moon, Sun } from "lucide-react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { useResolvedDark } from "@/app/providers/theme-provider";
import { DEFAULT_FONT_SIZE, useThemeStore } from "@/stores/theme";
import { useUiStore } from "@/stores/ui";
import { runWithThemeTransition, nextThemeMode } from "@/lib/theme-transition";
import { getBottomClearanceClass } from "@/lib/bottom-clearance";
import { cn } from "@/lib/cn";
import { EASE_OUT_SOFT, SPRING_LAYOUT } from "@/lib/motion";
import { useAuthBackgroundQuery } from "@/hooks/queries";
import { resolveImageUrl } from "@/lib/image";
import {
  AUTH_AMBIENT_BACKGROUND,
  AUTH_ANIMATED_BACKGROUND_POSTER,
  AUTH_ANIMATED_BACKGROUND_SRC,
  AUTH_GRADIENT_BACKGROUND,
} from "@/lib/auth-background";
import { Button } from "@/components/ui/button";
import { AuthThemeScope } from "@/components/domain/auth-theme-scope";
import { AuthPetals } from "@/components/domain/auth-petals";
import { BackToTop } from "@/components/domain/back-to-top";

const STATS = [
  { label: "当季花礼", value: "9 大品类" },
  { label: "履约节点", value: "4 步可追踪" },
  { label: "推荐依据", value: "透明可解释" },
];

const REVEAL: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.85, ease: EASE_OUT_SOFT },
  },
};

const GROUP: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.14, delayChildren: 0.22 } },
};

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

function AnimatedAuthBackground({ active }: { active: boolean }) {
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
    if (!active || failed) return;
    const pointer = (x?: number, y?: number, down?: boolean) => {
      const api = (
        frameRef.current?.contentWindow as NomadicBackgroundWindow | null
      )?.__NOMADIC_BG__;
      if (!api?.pointer) return;
      api.pointer(x, y, down);
    };
    const release = () => {
      if (!pressedRef.current) return;
      pressedRef.current = false;
      pointer(undefined, undefined, false);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      pointer(event.clientX, event.clientY);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || isInteractiveTarget(event.target)) return;
      pressedRef.current = true;
      pointer(event.clientX, event.clientY, true);
    };
    const onPointerUp = (event: PointerEvent) => {
      if (!pressedRef.current) return;
      pressedRef.current = false;
      pointer(event.clientX, event.clientY, false);
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("pointercancel", release);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("blur", release);
    };
  }, [active, failed]);

  return (
    <div
      className="absolute inset-0 overflow-hidden"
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
          title="动态场景背景"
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

export function AuthLayout({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const dark = useResolvedDark();
  const systemReducedMotion = useReducedMotion();
  const reduceMotionSetting = useThemeStore((state) => state.reduceMotion);
  const reduced = Boolean(systemReducedMotion || reduceMotionSetting);
  const setTheme = useThemeStore((state) => state.set);
  const authMascotModel = useUiStore((state) => state.authMascotModel);
  const authMascotCollapsed = useUiStore((state) => state.authMascotCollapsed);
  const { data: authBackground } = useAuthBackgroundQuery();
  const authFontSize = authBackground?.fontSize ?? DEFAULT_FONT_SIZE;
  const authMascotVisible = authBackground?.showMascot ?? true;
  const authBackToTopVisible = authBackground?.showBackToTop ?? true;
  const bottomClearanceClass = getBottomClearanceClass({
    mascotVisible: authMascotVisible,
    mascotCollapsed: authMascotCollapsed,
    backToTopVisible: authBackToTopVisible,
  });
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.add("auth-route");
    root.style.setProperty("--auth-font-scale", String(authFontSize / DEFAULT_FONT_SIZE));
    return () => {
      root.classList.remove("auth-route");
      root.style.removeProperty("--auth-font-scale");
    };
  }, [authFontSize]);
  const resolvedImage = resolveImageUrl(authBackground?.imageUrl);
  const backgroundImage = resolvedImage && resolvedImage !== failedUrl ? resolvedImage : null;
  const backgroundType = (
    authBackground?.backgroundType ?? (authBackground?.imageUrl ? "IMAGE" : "NONE")
  ).toUpperCase();
  const showGradient = backgroundType === "GRADIENT";
  const showAnimated = backgroundType === "ANIMATED";
  const showImage = backgroundType === "IMAGE" && Boolean(backgroundImage);
  const hasBackdrop = showGradient || showAnimated || showImage;
  const maskOpacity = authBackground?.backgroundOpacity ?? 0.78;
  const blur = authBackground?.backgroundBlur ?? 0;
  const surfaceOpacity = authBackground?.componentOpacity ?? 1;
  const surfacePercent = Math.round(surfaceOpacity * 100);

  return (
    <AuthThemeScope
      palette={authBackground?.palette ?? "default"}
      accent={authBackground?.accent ?? "sky"}
      customAccent={authBackground?.customAccent ?? "#38bdf8"}
      fontFamily={authBackground?.fontFamily ?? "default"}
      className="relative flex min-h-screen bg-background"
    >
      {/* 背景：管理端配置的图片 / 渐变 / 动态场景，未配置时使用品牌色环境光 */}
      <div className="fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        {showAnimated ? <AnimatedAuthBackground active={!reduced} /> : null}
        {showGradient ? (
          <div
            className="absolute inset-0"
            style={{ backgroundImage: AUTH_GRADIENT_BACKGROUND }}
          />
        ) : null}
        {showImage ? (
          <>
            <img
              src={backgroundImage ?? undefined}
              alt=""
              className="kenburns h-full w-full object-cover"
              style={{ filter: `blur(${blur}px)` }}
              onError={() => setFailedUrl(backgroundImage)}
            />
            <div
              className="absolute inset-0"
              style={{ backgroundColor: "var(--background)", opacity: maskOpacity }}
            />
          </>
        ) : null}
        {!hasBackdrop ? (
          <div
            className="absolute inset-0"
            style={{ background: AUTH_AMBIENT_BACKGROUND }}
          />
        ) : null}
      </div>

      {!showAnimated ? <AuthPetals className="z-[1]" /> : null}
      {!showAnimated ? <div className="grain fixed inset-0 z-[1]" aria-hidden /> : null}

      <aside className="relative z-[2] hidden w-[42%] max-w-[620px] flex-col justify-between p-10 lg:flex xl:p-14">
        <motion.div
          className="relative z-[1]"
          variants={GROUP}
          initial={reduced ? false : "hidden"}
          animate="show"
        >
          <motion.div variants={REVEAL}>
            <Link to="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
                <Flower2 className="h-5 w-5" strokeWidth={1.8} />
              </span>
              <span>
                <span className="block text-sm font-semibold tracking-tight">
                  花屿 Bloom Isle
                </span>
                <span className="block text-[10px] tracking-[0.18em] text-muted-foreground uppercase">
                  Floral Studio &amp; Shop
                </span>
              </span>
            </Link>
          </motion.div>
        </motion.div>

        <motion.div
          className="relative z-[1] max-w-md"
          variants={GROUP}
          initial={reduced ? false : "hidden"}
          animate="show"
        >
          <motion.p
            variants={REVEAL}
            className="text-[10px] font-medium tracking-[0.22em] text-primary uppercase"
          >
            A quiet flower studio
          </motion.p>
          <h1 className="mt-4 font-display text-[2rem] leading-[1.28] font-semibold tracking-tight xl:text-[2.5rem]">
            <span className="block overflow-hidden pb-0.5">
              <motion.span
                className="block"
                initial={reduced ? false : { y: "112%" }}
                animate={{ y: 0 }}
                transition={
                  reduced
                    ? { duration: 0 }
                    : { delay: 0.38, duration: 0.95, ease: EASE_OUT_SOFT }
                }
              >
                把当季的花，
              </motion.span>
            </span>
            <span className="block overflow-hidden pb-1">
              <motion.span
                className="block"
                initial={reduced ? false : { y: "112%" }}
                animate={{ y: 0 }}
                transition={
                  reduced
                    ? { duration: 0 }
                    : { delay: 0.52, duration: 0.95, ease: EASE_OUT_SOFT }
                }
              >
                交到在乎的人手里。
              </motion.span>
            </span>
          </h1>
          <motion.p
            variants={REVEAL}
            className="mt-5 text-sm leading-relaxed text-muted-foreground"
          >
            从挑选、下单到花艺师接单、备花与配送，每一步都清晰可见。
            这里没有夸张的营销，只有真实的花礼与顺手的经营工具。
          </motion.p>
          <div className="mt-9 grid grid-cols-3 gap-3">
            {STATS.map((item) => (
              <motion.div
                key={item.label}
                variants={REVEAL}
                whileHover={reduced ? undefined : { y: -3 }}
                transition={SPRING_LAYOUT}
                className="ui-card px-3.5 py-3.5"
              >
                <p className="text-[10px] tracking-wider text-muted-foreground uppercase">
                  {item.label}
                </p>
                <p className="mt-1.5 text-sm font-semibold">{item.value}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>

        <motion.div
          className="relative z-[1] flex items-center gap-4 pl-14 text-[11px] text-muted-foreground"
          variants={GROUP}
          initial={reduced ? false : "hidden"}
          animate="show"
        >
          <motion.span variants={REVEAL}>花屿 · 花艺经营台</motion.span>
          <motion.span variants={REVEAL} className="h-1 w-1 rounded-full bg-border" />
          <motion.span variants={REVEAL}>清澈，但不冷淡</motion.span>
        </motion.div>
      </aside>

      <main className="relative z-[2] flex flex-1 flex-col">
        <div className="flex items-center justify-between p-5 lg:justify-end">
          <Link to="/" className="flex items-center gap-2 lg:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
              <Flower2 className="h-4 w-4" strokeWidth={1.8} />
            </span>
            <span className="text-sm font-semibold">花屿 Bloom Isle</span>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            aria-label={dark ? "切换到亮色模式" : "切换到暗色模式"}
            style={
              showAnimated
                ? {
                    color: "#ffffff",
                    filter: "drop-shadow(0 1px 4px rgba(0, 0, 0, 0.55))",
                  }
                : undefined
            }
            onClick={() =>
              runWithThemeTransition(() => setTheme({ mode: nextThemeMode(dark) }))
            }
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </div>

        <div
          className={cn(
            "flex flex-1 items-center justify-center px-5 pb-14",
            bottomClearanceClass,
          )}
        >
          <motion.div
            className="w-full max-w-md"
            initial={reduced ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE_OUT_SOFT, delay: 0.12 }}
          >
            <div className="mb-6">
              <h2 className="font-display text-[1.75rem] font-semibold tracking-tight">
                {title}
              </h2>
              <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
            </div>
            <div
              className="glass-panel rounded-2xl p-6 sm:p-7"
              data-auth-panel
              style={{
                backgroundColor: `color-mix(in oklab, var(--card) ${surfacePercent}%, transparent)`,
              }}
            >
              {children}
            </div>
            {footer ? (
              <div className="mt-5 text-center text-xs text-muted-foreground">{footer}</div>
            ) : null}
          </motion.div>
        </div>
      </main>
      <BackToTop
        decorative
        mascotModel={authMascotModel}
        visible={authBackToTopVisible}
      />
    </AuthThemeScope>
  );
}
