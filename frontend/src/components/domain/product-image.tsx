import { useState, type ReactNode } from "react";
import { Flower2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { gradientFor, resolveImageUrl } from "@/lib/image";

interface ProductImageProps {
  src?: string | null;
  alt: string;
  seed?: string;
  className?: string;
  imageClassName?: string;
  iconClassName?: string;
  fit?: "cover" | "contain";
  overlay?: ReactNode;
  onImageLoad?: (naturalWidth: number, naturalHeight: number) => void;
}

export function ProductImage({
  src,
  alt,
  seed,
  className,
  imageClassName,
  iconClassName,
  fit = "cover",
  overlay,
  onImageLoad,
}: ProductImageProps) {
  const resolved = resolveImageUrl(src);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  const showImage = Boolean(resolved) && brokenSrc !== resolved;
  const loaded = Boolean(resolved) && loadedSrc === resolved;

  return (
    <div className={cn("relative overflow-hidden", className)}>
      {showImage ? (
        <img
          src={resolved ?? undefined}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={(event) => {
            if (resolved) setLoadedSrc(resolved);
            onImageLoad?.(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight);
          }}
          onError={() => {
            setBrokenSrc(resolved);
            setLoadedSrc(null);
          }}
          className={cn(
            "transition-[opacity,transform,scale] duration-500 ease-[var(--ease-out-soft)]",
            fit === "contain"
              ? "h-full w-full object-contain"
              : "absolute -top-px -left-px h-[calc(100%+2px)] w-[calc(100%+2px)] max-w-none object-cover",
            loaded ? "scale-100 opacity-100" : "scale-[1.02] opacity-0",
            imageClassName,
          )}
        />
      ) : (
        <div
          className={cn(
            "image-fallback flex h-full w-full items-center justify-center",
            imageClassName,
          )}
          style={{ background: seed ? gradientFor(seed) : undefined }}
          role="img"
          aria-label={alt}
        >
          <Flower2
            className={cn("motion-icon-float h-10 w-10 text-foreground/25", iconClassName)}
            strokeWidth={1.5}
            aria-hidden
          />
        </div>
      )}
      {overlay}
    </div>
  );
}
