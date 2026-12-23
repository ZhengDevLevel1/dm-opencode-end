import { Suspense, lazy, useState } from "react";

const SakuraTreeCanvas = lazy(() =>
  import("@/components/domain/sakura-tree-canvas").then((module) => ({
    default: module.SakuraTreeCanvas,
  })),
);

const FINE_LEAF = "M0 0C8-10 24-11 36 0 24 11 8 10 0 0Z";
const PETAL =
  "M0-6C-9-10-16-20-12-29-9-36-3-37 0-32 3-37 9-36 12-29 16-20 9-10 0-6Z";
const SPARKLE =
  "M0-7C1.2-2 2-1.2 7 0 2 1.2 1.2 2 0 7-1.2 2-2 1.2-7 0-2-1.2-1.2-2 0-7Z";

const PETAL_ANGLES = [0, 72, 144, 216, 288];
const INNER_PETAL_ANGLES = [36, 108, 180, 252, 324];

const GRASS_BLADES: Array<{
  d: string;
  className: string;
  delay: string;
  duration: string;
}> = [
  {
    d: "M18 87C20 72 17 59 8 46C23 56 27 71 27 87Z",
    className: "fill-flower-leaf/25",
    delay: "-0.8s",
    duration: "5.8s",
  },
  {
    d: "M31 87C32 68 36 51 45 35C39 53 39 70 40 87Z",
    className: "fill-flower-leaf/35",
    delay: "-1.7s",
    duration: "6.4s",
  },
  {
    d: "M48 87C48 73 43 60 34 49C49 58 56 72 57 87Z",
    className: "fill-flower-leaf/25",
    delay: "-0.2s",
    duration: "5.2s",
  },
  {
    d: "M64 87C66 76 74 67 84 60C76 70 74 79 74 87Z",
    className: "fill-flower-leaf/35",
    delay: "-1.3s",
    duration: "4.7s",
  },
  {
    d: "M100 87C102 69 99 51 91 36C107 49 111 69 111 87Z",
    className: "fill-flower-leaf/25",
    delay: "-2.2s",
    duration: "6.2s",
  },
  {
    d: "M116 87C118 65 124 48 135 31C128 52 128 71 129 87Z",
    className: "fill-flower-leaf/40",
    delay: "-1.1s",
    duration: "6.7s",
  },
  {
    d: "M166 87C168 75 161 63 150 55C164 61 171 72 173 87Z",
    className: "fill-flower-leaf/25",
    delay: "-0.5s",
    duration: "5.1s",
  },
  {
    d: "M194 87C196 71 193 56 184 43C199 54 203 70 203 87Z",
    className: "fill-flower-leaf/30",
    delay: "-1.4s",
    duration: "6s",
  },
  {
    d: "M72 87C73 79 74 71 78 64C77 72 78 80 82 87Z",
    className: "fill-flower-leaf/45",
    delay: "-1.6s",
    duration: "4.6s",
  },
  {
    d: "M178 87C179 77 183 68 189 61C186 70 186 79 188 87Z",
    className: "fill-flower-leaf/40",
    delay: "-2.5s",
    duration: "4.8s",
  },
];

const SPRIG_LEAVES: Array<[number, number, number, number, string]> = [
  [62, 252, 206, 0.62, "fill-flower-leaf/30"],
  [69, 230, -26, 0.68, "fill-flower-leaf/35"],
  [73, 206, 200, 0.64, "fill-flower-leaf/30"],
  [79, 182, -22, 0.66, "fill-flower-leaf/35"],
  [83, 154, 196, 0.58, "fill-flower-leaf/30"],
  [75, 124, -30, 0.58, "fill-flower-leaf/35"],
  [69, 98, 204, 0.5, "fill-flower-leaf/30"],
  [73, 74, -36, 0.42, "fill-flower-leaf/35"],
  [97, 165, -58, 0.42, "fill-flower-leaf/35"],
];

export function GrassMeadow() {
  return (
    <svg viewBox="0 0 260 92" fill="none" aria-hidden className="h-full w-full">
      <ellipse cx="120" cy="87" rx="104" ry="4" className="fill-primary/10" />
      <path
        d="M10 88C56 82 170 82 220 88"
        strokeWidth="1"
        strokeDasharray="2 6"
        className="stroke-flower-leaf/30"
      />
      {GRASS_BLADES.map((blade, index) => (
        <g
          key={index}
          className="hero-grass-sway"
          style={{ animationDelay: blade.delay, animationDuration: blade.duration }}
        >
          <path d={blade.d} className={blade.className} />
        </g>
      ))}
      <g
        className="hero-grass-sway"
        style={{ animationDelay: "-1.9s", animationDuration: "5.5s" }}
      >
        <path
          d="M143 87C143 70 146 56 151 44C150 58 150 72 151 87Z"
          className="fill-flower-leaf/35"
        />
        <path
          d="M150 68C154 63 159 61 164 61C160 66 155 69 150 71Z"
          className="fill-flower-leaf/35"
        />
        <Blossom
          x={152}
          y={40}
          scale={0.24}
          outer="fill-flower-rose/45"
          inner="fill-flower-rose/25"
        />
      </g>
      <g
        className="hero-grass-sway"
        style={{ animationDelay: "-2.7s", animationDuration: "5.9s" }}
      >
        <path
          d="M76 88C76 79 78 71 82 64C81 72 81 80 82 88Z"
          className="fill-flower-leaf/45"
        />
        <Blossom
          x={83}
          y={60}
          scale={0.2}
          outer="fill-flower-lilac/45"
          inner="fill-flower-rose/25"
        />
      </g>
      <g className="fill-flower-amber/50">
        <circle cx="58" cy="76" r="1.3" />
        <circle cx="160" cy="72" r="1.1" />
      </g>
    </svg>
  );
}

function Blossom({
  x,
  y,
  scale = 1,
  outer = "fill-flower-rose/40",
  inner = "fill-flower-rose/24",
}: {
  x: number;
  y: number;
  scale?: number;
  outer?: string;
  inner?: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <g className={outer}>
        {PETAL_ANGLES.map((angle) => (
          <path key={`outer-${angle}`} d={PETAL} transform={`rotate(${angle})`} />
        ))}
      </g>
      <g className={inner}>
        {INNER_PETAL_ANGLES.map((angle) => (
          <path
            key={`inner-${angle}`}
            d={PETAL}
            transform={`rotate(${angle}) scale(0.58)`}
          />
        ))}
      </g>
      <circle r="5.4" className="fill-flower-amber/40" />
      <circle r="2.1" className="fill-flower-amber/80" />
    </g>
  );
}

function Bud({
  x,
  y,
  rotate = 0,
  scale = 1,
  tone = "fill-flower-rose/45",
  inner = "fill-flower-rose/28",
}: {
  x: number;
  y: number;
  rotate?: number;
  scale?: number;
  tone?: string;
  inner?: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}>
      <path
        d="M0 10C-9 2-11-12-2-26 2-31 6-31 9-26 15-14 10 2 0 10Z"
        className={tone}
      />
      <path d="M0 10C-4 2-5-10 1-22 6-12 6 1 0 10Z" className={inner} />
      <path d="M0 10C-5 8-8 4-9-1-4 1-1 5 0 10Z" className="fill-flower-leaf/45" />
      <path d="M0 10C5 8 8 4 9-1 4 1 1 5 0 10Z" className="fill-flower-leaf/45" />
    </g>
  );
}

export function BotanicalSprig({
  mirrored = false,
  className,
}: {
  mirrored?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 150 280"
      fill="none"
      aria-hidden
      className={className}
      style={mirrored ? { scale: "-1 1" } : undefined}
    >
      <g fill="none" strokeLinecap="round" className="stroke-flower-leaf/55">
        <path
          d="M66 272C56 244 70 226 74 202C78 178 88 162 82 138C76 114 62 104 72 80C80 64 84 52 80 32"
          strokeWidth="2"
        />
        <path d="M72 110C68 104 63 100 59 96" strokeWidth="1.4" />
        <path d="M81 172C90 168 98 162 102 156" strokeWidth="1.4" />
        <path d="M74 202C64 198 54 190 46 180" strokeWidth="1.4" />
      </g>

      {SPRIG_LEAVES.map(([x, y, rotate, scale, tone], index) => (
        <g
          key={`sprig-leaf-${index}`}
          transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}
        >
          <path d={FINE_LEAF} className={tone} />
          <path
            d="M3 0C13-1 24-1 32 0"
            className="stroke-flower-leaf/45"
            strokeWidth={1.2}
            strokeLinecap="round"
          />
        </g>
      ))}

      <Bud x={80} y={36} rotate={4} scale={0.5} />
      <Bud x={44} y={176} rotate={-42} scale={0.55} />
      <Blossom
        x={114}
        y={156}
        scale={0.5}
        outer="fill-flower-lilac/40"
        inner="fill-flower-rose/24"
      />
      <Blossom x={58} y={88} scale={0.72} />

      <path
        d={SPARKLE}
        transform="translate(28 132) scale(0.58)"
        className="fill-flower-amber/50"
      />
    </svg>
  );
}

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

      <div className="pointer-events-none absolute right-2 bottom-1 hidden w-[208px] @min-[480px]:block @min-[560px]:right-3 @min-[560px]:bottom-2 @min-[560px]:w-[236px]">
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
