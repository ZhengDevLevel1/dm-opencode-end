import { Suspense, lazy, useState } from "react";

const SakuraTreeCanvas = lazy(() =>
  import("@/components/domain/sakura-tree-canvas").then((module) => ({
    default: module.SakuraTreeCanvas,
  })),
);

export function HeroFrameDecor() {
  const [sakuraReady, setSakuraReady] = useState(false);
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    >
      <div className="absolute -left-24 top-1/2 h-72 w-72 -translate-y-1/2 rounded-full bg-flower-rose/15 blur-3xl" />
      <div className="absolute -right-24 top-1/2 h-72 w-72 -translate-y-1/2 rounded-full bg-primary/15 blur-3xl" />
      <div
        className="absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            "radial-gradient(var(--primary) 0.65px, transparent 0.65px)",
          backgroundSize: "15px 15px",
        }}
      />
      <div className="absolute inset-2.5 rounded-[1.35rem] border border-flower-amber/25" />
      <div className="absolute inset-4 rounded-[1.15rem] border border-dashed border-primary/10" />

      <div className="pointer-events-none absolute right-2 bottom-1 hidden w-[280px] translate-y-[calc(43%+10px)] @min-[480px]:block @min-[560px]:right-3 @min-[560px]:bottom-2 @min-[560px]:w-[340px]">
        <div data-hero-sakura="true" className="relative aspect-square w-full">
          <img
            src="/images/hero/terminus-sakura.webp"
            alt=""
            draggable={false}
            className={`absolute inset-0 h-full w-full select-none object-contain transition-opacity duration-200 ${
              sakuraReady ? "opacity-0" : "opacity-100"
            }`}
          />
          <Suspense fallback={null}>
            <SakuraTreeCanvas
              className="pointer-events-none absolute inset-0 h-full w-full"
              onReady={() => setSakuraReady(true)}
            />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
