import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";

const MIN_ZOOM = 1;
const MAX_ZOOM = 5;

interface ChatImagePreviewProps {
  open: boolean;
  imageUrl: string;
  onOpenChange: (open: boolean) => void;
}

export function ChatImagePreview({
  open,
  imageUrl,
  onOpenChange,
}: ChatImagePreviewProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef(MIN_ZOOM);
  const panRef = useRef({ x: 0, y: 0 });
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    panX: number;
    panY: number;
  } | null>(null);
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  const reset = useCallback(() => {
    zoomRef.current = MIN_ZOOM;
    panRef.current = { x: 0, y: 0 };
    dragRef.current = null;
    setZoom(MIN_ZOOM);
    setPan({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    if (open) reset();
  }, [open, imageUrl, reset]);

  useEffect(() => {
    if (!open) return;
    const area = viewportRef.current;
    if (!area) return;
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const factor = event.deltaY < 0 ? 1.15 : 0.87;
      const next = Math.min(
        MAX_ZOOM,
        Math.max(MIN_ZOOM, zoomRef.current * factor),
      );
      if (next === zoomRef.current) return;
      zoomRef.current = next;
      setZoom(next);
      if (next === MIN_ZOOM) {
        panRef.current = { x: 0, y: 0 };
        setPan({ x: 0, y: 0 });
      }
    };
    area.addEventListener("wheel", handleWheel, { passive: false });
    return () => area.removeEventListener("wheel", handleWheel);
  }, [open]);

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="查看图片"
      description="滚轮缩放，拖拽查看细节，双击图片可复位"
      size="xl"
      className="max-w-5xl"
      contentClassName="px-3 py-3 sm:px-4"
      footer={
        <Button type="button" variant="outline" size="sm" onClick={reset}>
          <RotateCcw className="h-3.5 w-3.5" />
          重置
        </Button>
      }
    >
      <div
        ref={viewportRef}
        className={cn(
          "relative flex h-[52vh] min-h-[260px] w-full touch-none items-center justify-center overflow-hidden rounded-xl bg-foreground/[0.04] select-none sm:h-[60vh]",
          zoom > MIN_ZOOM
            ? "cursor-grab active:cursor-grabbing"
            : "cursor-zoom-in",
        )}
        onDoubleClick={reset}
        onPointerDown={(event) => {
          if (zoomRef.current <= MIN_ZOOM) return;
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          dragRef.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            panX: panRef.current.x,
            panY: panRef.current.y,
          };
        }}
        onPointerMove={(event) => {
          const drag = dragRef.current;
          if (!drag || event.pointerId !== drag.pointerId) return;
          const next = {
            x: drag.panX + (event.clientX - drag.startX),
            y: drag.panY + (event.clientY - drag.startY),
          };
          panRef.current = next;
          setPan(next);
        }}
        onPointerUp={(event) => {
          if (dragRef.current?.pointerId === event.pointerId) {
            dragRef.current = null;
          }
        }}
        onPointerCancel={(event) => {
          if (dragRef.current?.pointerId === event.pointerId) {
            dragRef.current = null;
          }
        }}
      >
        <img
          src={imageUrl}
          alt="聊天图片"
          draggable={false}
          className="max-h-full max-w-full select-none object-contain will-change-transform"
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          }}
        />
        <span className="motion-badge-in pointer-events-none absolute right-3 bottom-3 rounded-full bg-foreground/55 px-2 py-0.5 text-[11px] text-background">
          {Math.round(zoom * 100)}%
        </span>
      </div>
    </Dialog>
  );
}
