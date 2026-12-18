import { cloneElement, isValidElement, useState, type ReactElement, type ReactNode } from "react";
import {
  Asterisk,
  Flower2,
  Heart,
  Leaf,
  PenLine,
  Quote,
  Ribbon,
  Scissors,
  Sparkles,
  Sprout,
  Stamp,
} from "lucide-react";
import { cn } from "@/lib/cn";

interface FloristNoteProps {
  productName: string;
  description?: string;
  className?: string;
  variant?: number;
}

interface NoteContext {
  name: string;
  text: string;
  className?: string;
}

const DEFAULT_TEXT =
  "每一枝花都经过挑选与修剪，保留自然的姿态与呼吸感。希望它抵达你手中时，仍带着花房清晨的露水与心意。";

function NoteLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("text-[0.625rem] font-medium uppercase tracking-[0.32em] text-muted-foreground", className)}>
      {children}
    </p>
  );
}

function NoteBody({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-sm leading-7 text-muted-foreground", className)}>{children}</p>;
}

function NoteSignature({ name, className }: { name: string; className?: string }) {
  return (
    <p className={cn("text-[0.6875rem] tracking-[0.18em] text-muted-foreground/80", className)}>
      — Florist for {name}
    </p>
  );
}

const NOTE_VARIANTS: Array<(context: NoteContext) => ReactNode> = [
  ({ name, text, className }) => (
    <section
      className={cn(
        "relative overflow-hidden rounded-2xl border border-border/70 bg-card px-7 py-8 sm:px-10 sm:py-10",
        className,
      )}
    >
      <Quote className="absolute -right-3 top-1 h-28 w-28 text-flower-rose/10" strokeWidth={1} />
      <div className="relative max-w-3xl">
        <NoteLabel>Florist&apos;s Note</NoteLabel>
        <blockquote className="mt-4 font-display text-xl leading-relaxed text-foreground/90 sm:text-2xl">
          “{text}”
        </blockquote>
        <div className="mt-6 flex items-center gap-3">
          <span className="h-px w-8 bg-flower-rose/40" />
          <NoteSignature name={name} className="uppercase tracking-[0.24em]" />
        </div>
      </div>
    </section>
  ),
  ({ name, text, className }) => (
    <section className={cn("rounded-2xl bg-muted/30 px-6 py-10 text-center sm:px-12", className)}>
      <Sparkles className="mx-auto h-5 w-5 text-flower-rose" />
      <NoteLabel className="mt-4">A note from our florist</NoteLabel>
      <h2 className="mt-3 font-display text-2xl tracking-tight text-foreground sm:text-3xl">把心意，交给花来说</h2>
      <NoteBody className="mx-auto mt-3 max-w-xl">{text}</NoteBody>
      <NoteSignature name={name} className="mt-5" />
    </section>
  ),
  ({ name, text, className }) => (
    <section
      className={cn(
        "relative overflow-hidden rounded-2xl bg-muted/30 px-7 py-9 sm:px-10",
        className,
      )}
    >
      <div className="absolute -right-8 -top-8 h-36 w-36 rounded-full border border-primary/15" />
      <div className="relative max-w-2xl">
        <p className="text-[0.625rem] uppercase tracking-[0.3em] text-primary/80">Florist&apos;s Note</p>
        <h2 className="mt-3 font-display text-2xl leading-tight tracking-tight text-foreground sm:text-3xl">
          花有花期，心意没有
        </h2>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">{text}</p>
        <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-transparent px-3 py-1.5 text-xs text-primary">
          <Flower2 className="h-3.5 w-3.5" /> {name}
        </div>
      </div>
    </section>
  ),
  ({ name, text, className }) => (
    <section
      className={cn(
        "grid gap-6 rounded-2xl border border-border/60 bg-card p-6 sm:grid-cols-[auto_1fr] sm:p-9",
        className,
      )}
    >
      <div className="flex items-center gap-3 sm:flex-col sm:items-start">
        <span className="font-display text-3xl leading-none text-primary/30">01</span>
        <span className="hidden h-full min-h-24 w-px bg-border sm:block" />
        <NoteLabel className="sm:[writing-mode:vertical-rl]">Florist&apos;s Note</NoteLabel>
      </div>
      <div className="max-w-2xl">
        <h2 className="font-display text-2xl leading-tight tracking-tight text-foreground sm:text-3xl">
          从一枝花开始
        </h2>
        <NoteBody className="mt-3">{text}</NoteBody>
        <NoteSignature name={name} className="mt-5" />
      </div>
    </section>
  ),
  ({ name, text, className }) => (
    <section className={cn("rounded-xl border border-border/70 bg-card p-6 sm:p-8", className)}>
      <div className="flex items-center justify-between gap-4 border-b border-dashed border-border pb-4">
        <NoteLabel>Florist&apos;s Note</NoteLabel>
        <span className="max-w-[45%] truncate font-mono text-[0.625rem] uppercase tracking-[0.18em] text-muted-foreground">
          No. {name}
        </span>
      </div>
      <p className="mt-5 font-display text-xl leading-relaxed text-foreground/90">{text}</p>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-border pt-4 text-[0.625rem] uppercase tracking-[0.18em] text-muted-foreground">
        <span>Hand tied</span>
        <span>Fresh daily</span>
        <span>With care</span>
      </div>
    </section>
  ),
  ({ name, text, className }) => (
    <section
      className={cn(
        "relative overflow-hidden rounded-3xl border border-border/50 bg-card/70 p-7 backdrop-blur-sm sm:p-10",
        className,
      )}
    >
      <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-primary/10 blur-2xl" />
      <div className="absolute -bottom-12 -left-10 h-40 w-40 rounded-full bg-flower-rose/10 blur-2xl" />
      <div className="relative max-w-2xl">
        <NoteLabel>Atelier note</NoteLabel>
        <p className="mt-4 font-display text-xl leading-relaxed text-foreground/90">{text}</p>
        <NoteSignature name={name} className="mt-5" />
      </div>
    </section>
  ),
  ({ name, text, className }) => (
    <section
      className={cn(
        "relative overflow-hidden rounded-3xl border border-border/60 bg-card",
        className,
      )}
    >
      <div className="relative max-w-2xl p-7 sm:p-10">
        <p className="text-[0.625rem] uppercase tracking-[0.32em] text-muted-foreground">From the flower room</p>
        <h2 className="mt-3 font-display text-2xl tracking-tight text-foreground sm:text-3xl">一束花，一段心事</h2>
        <p className="mt-3 text-sm leading-7 text-muted-foreground">{text}</p>
        <p className="mt-5 text-[0.6875rem] tracking-[0.18em] text-muted-foreground/80">— Florist for {name}</p>
      </div>
    </section>
  ),
  ({ name, text, className }) => (
    <section className={cn("rounded-2xl border border-border/60 bg-card p-7 sm:p-10", className)}>
      <div className="grid gap-7 md:grid-cols-[1fr_0.7fr]">
        <div>
          <NoteLabel>Editorial / 花艺手记</NoteLabel>
          <h2 className="mt-3 font-display text-2xl leading-tight tracking-tight text-foreground sm:text-3xl">
            让花，替你说出
            <br />
            那些没说出口的话
          </h2>
          <NoteBody className="mt-4 max-w-lg">{text}</NoteBody>
        </div>
        <div className="border-l border-border/60 pl-5 md:pl-7">
          <p className="text-xs leading-6 text-muted-foreground">
            作品：{name}
            <br />
            花材：当日鲜切花
            <br />
            包装：手工包装
          </p>
          <div className="mt-5 flex items-center gap-2 text-xs text-flower-rose">
            <Leaf className="h-3.5 w-3.5" /> 自然姿态，独一无二
          </div>
        </div>
      </div>
    </section>
  ),
  ({ name, text, className }) => (
    <section
      className={cn(
        "relative overflow-hidden rounded-xl border border-border/70 bg-card p-6 sm:p-8",
        className,
      )}
    >
      <div className="absolute right-5 top-5 flex h-12 w-12 items-center justify-center rounded-md border border-dashed border-primary/30 text-primary/60">
        <Stamp className="h-5 w-5" />
      </div>
      <NoteLabel>Postcard from Bloom Isle</NoteLabel>
      <p className="mt-5 max-w-2xl font-display text-xl leading-relaxed text-foreground/90">{text}</p>
      <div className="mt-6 space-y-2 pr-16">
        <div className="h-px bg-border/70" />
        <div className="h-px w-3/4 bg-border/50" />
      </div>
      <NoteSignature name={name} className="mt-4" />
    </section>
  ),
  ({ name, text, className }) => (
    <section className={cn("relative rounded-sm border border-border/60 bg-muted/30 p-7 shadow-sm sm:p-9", className)}>
      <span className="absolute -top-2 left-8 h-4 w-20 rotate-[-2deg] bg-flower-amber/30" />
      <NoteLabel>Handwritten note</NoteLabel>
      <p className="mt-4 font-display text-xl leading-9 text-foreground/90">{text}</p>
      <NoteSignature name={name} className="mt-5" />
    </section>
  ),
  ({ name, text, className }) => (
    <section className={cn("rounded-2xl border border-border/60 bg-card p-7 sm:p-9", className)}>
      <NoteLabel>The making of</NoteLabel>
      <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center">
        {[
          { icon: Scissors, label: "选材" },
          { icon: PenLine, label: "修剪" },
          { icon: Heart, label: "手作" },
        ].map((step, index) => (
          <div key={step.label} className="contents">
            <div className="flex items-center gap-3 rounded-xl bg-muted/40 px-3 py-2.5 sm:justify-center">
              <step.icon className="h-3.5 w-3.5 text-flower-rose" />
              <span className="text-xs text-muted-foreground">{step.label}</span>
            </div>
            {index < 2 ? <span className="hidden h-px w-6 bg-border sm:block" /> : null}
          </div>
        ))}
      </div>
      <NoteBody className="mt-5">{text}</NoteBody>
      <NoteSignature name={name} className="mt-4" />
    </section>
  ),
  ({ name, text, className }) => (
    <section
      className={cn(
        "relative rounded-3xl border border-primary/25 bg-primary/[0.06] p-7 sm:p-10",
        className,
      )}
    >
      <Leaf className="absolute left-4 top-4 h-5 w-5 text-primary/50" />
      <Leaf className="absolute bottom-4 right-4 h-5 w-5 rotate-180 text-primary/50" />
      <div className="mx-auto max-w-2xl text-center">
        <NoteLabel className="text-primary">Botanical note</NoteLabel>
        <p className="mt-4 font-display text-xl leading-relaxed text-foreground/90">{text}</p>
        <NoteSignature name={name} className="mt-5" />
      </div>
    </section>
  ),
  ({ name, text, className }) => (
    <section
      className={cn(
        "relative overflow-hidden rounded-2xl border border-border/60 bg-card px-7 pb-8 pt-12 sm:px-10",
        className,
      )}
    >
      <div className="absolute left-6 top-0 flex items-center gap-2 rounded-b-lg bg-primary px-4 py-2 text-[0.625rem] uppercase tracking-[0.22em] text-primary-foreground">
        <Ribbon className="h-3.5 w-3.5" /> Florist&apos;s Note
      </div>
      <p className="mt-4 max-w-2xl font-display text-xl leading-relaxed text-foreground/90">{text}</p>
      <NoteSignature name={name} className="mt-5" />
    </section>
  ),
  ({ name, text, className }) => (
    <section className={cn("relative overflow-hidden rounded-3xl bg-muted/30 p-7 sm:p-10", className)}>
      <Quote className="absolute -left-4 -top-6 h-40 w-40 text-primary/10" strokeWidth={0.8} />
      <div className="relative max-w-2xl">
        <NoteLabel>Words from the atelier</NoteLabel>
        <p className="mt-4 font-display text-2xl leading-relaxed text-foreground/90">“{text}”</p>
        <NoteSignature name={name} className="mt-6" />
      </div>
    </section>
  ),
  ({ name, text, className }) => (
    <section
      className={cn(
        "relative overflow-hidden rounded-3xl border border-border/50 bg-card p-7 sm:p-10",
        className,
      )}
    >
      <Flower2 className="absolute right-6 top-6 h-16 w-16 text-flower-rose/15" strokeWidth={1} />
      <Sparkles className="absolute bottom-7 right-10 h-4 w-4 text-primary/30" />
      <div className="relative max-w-2xl">
        <NoteLabel>Petal &amp; paper</NoteLabel>
        <h2 className="mt-3 font-display text-2xl tracking-tight text-foreground sm:text-3xl">以花为笺</h2>
        <p className="mt-3 text-sm leading-7 text-muted-foreground">{text}</p>
        <NoteSignature name={name} className="mt-5" />
      </div>
    </section>
  ),
  ({ name, text, className }) => (
    <section className={cn("border-y border-border/70 py-8", className)}>
      <div className="grid gap-6 sm:grid-cols-[9rem_1fr]">
        <div className="flex items-start gap-3">
          <span className="mt-1.5 h-2 w-2 rounded-full bg-primary" />
          <NoteLabel>Florist&apos;s Note</NoteLabel>
        </div>
        <div>
          <p className="font-display text-2xl leading-relaxed text-foreground/90">{text}</p>
          <NoteSignature name={name} className="mt-4" />
        </div>
      </div>
    </section>
  ),
  ({ name, text, className }) => (
    <section
      className={cn(
        "relative rounded-lg border border-flower-amber/30 bg-flower-amber/[0.08] p-7 sm:p-9",
        className,
      )}
    >
      <span className="absolute right-0 top-0 h-8 w-8 rounded-bl-lg border-b border-l border-flower-amber/30 bg-card" />
      <NoteLabel className="text-flower-amber">A little note</NoteLabel>
      <p className="mt-4 font-display text-xl leading-8 text-foreground/90">{text}</p>
      <NoteSignature name={name} className="mt-5" />
    </section>
  ),
  ({ name, text, className }) => (
    <section
      className={cn(
        "relative overflow-hidden rounded-3xl border border-border/60 bg-card p-7 sm:p-10",
        className,
      )}
    >
      <div className="absolute right-6 top-1/2 hidden h-24 w-24 -translate-y-1/2 items-center justify-center rounded-full border border-primary/20 text-center text-[0.5625rem] uppercase tracking-[0.18em] text-primary/70 sm:flex">
        Bloom
        <br />
        Isle
        <br />
        Atelier
      </div>
      <div className="relative max-w-xl">
        <NoteLabel>Sealed with care</NoteLabel>
        <p className="mt-4 font-display text-xl leading-relaxed text-foreground/90">{text}</p>
        <NoteSignature name={name} className="mt-5" />
      </div>
    </section>
  ),
  ({ name, text, className }) => (
    <section className={cn("rounded-2xl bg-secondary/60 p-7 sm:p-9", className)}>
      <div className="flex items-baseline justify-between gap-4">
        <NoteLabel>Note no. 01</NoteLabel>
        <span className="font-display text-5xl leading-none text-primary/20">01</span>
      </div>
      <p className="mt-3 font-display text-xl leading-relaxed text-foreground/90">{text}</p>
      <div className="mt-5 flex items-center gap-2 text-[0.6875rem] text-muted-foreground">
        <Sprout className="h-3.5 w-3.5 text-flower-leaf" /> 当日花材 · 手工制作
      </div>
      <NoteSignature name={name} className="mt-3" />
    </section>
  ),
  ({ name, text, className }) => (
    <section
      className={cn(
        "relative overflow-hidden rounded-3xl bg-muted/30 p-7 sm:p-10",
        className,
      )}
    >
      <Flower2 className="absolute -bottom-8 -right-6 h-48 w-48 text-primary/10" strokeWidth={0.7} />
      <Asterisk className="absolute right-10 top-8 h-5 w-5 text-primary/30" />
      <div className="relative max-w-2xl">
        <p className="text-[0.625rem] uppercase tracking-[0.32em] text-muted-foreground">
          Bloom Isle / Florist&apos;s Note
        </p>
        <p className="mt-4 font-display text-2xl leading-relaxed text-foreground sm:text-3xl">“{text}”</p>
        <p className="mt-6 text-[0.6875rem] tracking-[0.18em] text-muted-foreground/80">— Florist for {name}</p>
      </div>
    </section>
  ),
];

export function FloristNote({ productName, description, className, variant: forcedVariant }: FloristNoteProps) {
  const name = productName || "这束花";
  const text = description?.trim() || DEFAULT_TEXT;
  const [randomVariant] = useState(() => Math.floor(Math.random() * NOTE_VARIANTS.length));
  const variant =
    forcedVariant === undefined
      ? randomVariant
      : Math.min(Math.max(Math.floor(forcedVariant), 0), NOTE_VARIANTS.length - 1);
  const render = NOTE_VARIANTS[variant] ?? NOTE_VARIANTS[0];

  const content = render({ name, text, className });
  if (isValidElement(content)) {
    return cloneElement(content as ReactElement<{ className?: string }>, {
      className: cn((content.props as { className?: string }).className, "motion-reveal"),
    });
  }
  return <>{content}</>;
}
