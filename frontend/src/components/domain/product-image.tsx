import { useEffect, useState, type ReactNode } from "react";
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
}: ProductImageProps) {
  const resolved = resolveImageUrl(src);
  const [broken, setBroken] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const showImage = resolved && !broken;

  useEffect(() => {
    setLoaded(false);
  }, [resolved]);

  return (
    <div className={cn("relative overflow-hidden", className)}>
      {showImage ? (
        <img
          src={resolved}
          alt={alt}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => {
            setBroken(true);
            setLoaded(false);
          }}
          className={cn(
            "h-full w-full transition-[opacity,transform] duration-500 ease-[var(--ease-out-soft)]",
            fit === "contain" ? "object-contain" : "object-cover",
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
