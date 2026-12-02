import { useEffect, useMemo, useRef, useState } from "react";
import { GripVertical, ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { useLongPressSort } from "@/hooks/use-long-press-sort";
import { getErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { resolveImageUrl } from "@/lib/image";
import { fileService } from "@/lib/services";
import { toast } from "@/stores/toast";
import type { ImageCategory } from "@/types/api";
import { ImageCropDialog } from "@/components/domain/image-crop-dialog";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

interface CropItem {
  file: File;
  url: string;
}

interface MultiImageUploadProps {
  value: string[];
  onChange: (urls: string[]) => void;
  category: ImageCategory;
  max?: number;
  className?: string;
  tileClassName?: string;
  label?: string;
  hint?: string;
  showPrimary?: boolean;
  sortable?: boolean;
  dragHandle?: boolean;
  imageLabel?: (index: number) => string;
  cropAspect?: number;
}

export function MultiImageUpload({
  value,
  onChange,
  category,
  max = 8,
  className,
  tileClassName = "aspect-[4/5]",
  label = "上传图片",
  hint,
  showPrimary = true,
  sortable = false,
  dragHandle = false,
  imageLabel,
  cropAspect = 1,
}: MultiImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const valueRef = useRef(value);
  const [uploading, setUploading] = useState(0);
  const [cropQueue, setCropQueue] = useState<CropItem[]>([]);
  const cropSource = cropQueue[0] ?? null;
  const full = value.length >= max;
  const imageLabelAsHandle = sortable && dragHandle && Boolean(imageLabel);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const commit = (urls: string[]) => {
    valueRef.current = urls;
    onChange(urls);
  };

  const sortableItems = useMemo(
    () => value.map((url, index) => ({ id: index, url })),
    [value],
  );
  const imageSort = useLongPressSort({
    items: sortableItems,
    group: "multi-image-upload",
    onCommit: (items) => commit(items.map((item) => item.url)),
    disabled: !sortable || uploading > 0,
    dragHandle,
    delay: dragHandle ? 0 : undefined,
  });

  const uploadFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setUploading((count) => count + files.length);
    const uploaded: string[] = [];
    try {
      for (const file of files) {
        try {
          const result = await fileService.uploadImage(file, category);
          uploaded.push(result.url);
        } catch (error) {
          toast.error("图片上传失败", getErrorMessage(error));
        }
      }
      if (uploaded.length > 0) {
        commit([...valueRef.current, ...uploaded].slice(0, max));
      }
    } finally {
      setUploading((count) => Math.max(0, count - files.length));
    }
  };

  const handleFiles = (files: File[]) => {
    const remaining = max - valueRef.current.length;
    if (remaining <= 0) return;
    const queue = files.slice(0, remaining);
    const directUploads: File[] = [];
    const crops: CropItem[] = [];
    for (const file of queue) {
      if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
        toast.error("图片格式不支持", `${file.name} 不是 JPG、PNG、WEBP 或 GIF 图片。`);
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        toast.error("图片过大", `${file.name} 超过 5MB。`);
        continue;
      }
      if (file.type === "image/gif") {
        directUploads.push(file);
      } else {
        crops.push({ file, url: URL.createObjectURL(file) });
      }
    }
    if (crops.length > 0) {
      setCropQueue((current) => [...current, ...crops]);
    }
    if (directUploads.length > 0) {
      void uploadFiles(directUploads);
    }
  };

  const shiftCrop = () => {
    setCropQueue((current) => {
      const [first, ...rest] = current;
      if (first) URL.revokeObjectURL(first.url);
      return rest;
    });
  };

  const cancelCrop = () => {
    setCropQueue((current) => {
      current.forEach((item) => URL.revokeObjectURL(item.url));
      return [];
    });
  };

  const removeAt = (index: number) => {
    commit(value.filter((_, current) => current !== index));
  };

  const makePrimary = (index: number) => {
    if (index === 0) return;
    const next = [...value];
    const [item] = next.splice(index, 1);
    commit([item, ...next]);
  };

  return (
    <div className={className}>
      <div
        {...(sortable ? imageSort.getGroupProps() : {})}
        className="grid grid-cols-3 gap-2 sm:grid-cols-4"
      >
        {value.map((url, index) => {
          const resolved = resolveImageUrl(url);
          const sortProps = sortable ? imageSort.getItemProps(index) : {};
          return (
            <div
              key={url}
              {...(dragHandle ? {} : sortProps)}
              data-sortable-id={sortable ? index : undefined}
              title={
                sortable
                  ? dragHandle
                    ? imageLabel
                      ? "拖动图片左上角标签排序；聚焦后可用方向键调整"
                      : "拖动图片上方按钮排序；聚焦按钮后可用方向键调整"
                    : "长按图片拖动排序；聚焦后可用方向键调整"
                  : undefined
              }
              className={cn(
                "group relative overflow-hidden rounded-lg border border-border bg-muted/30",
                sortable &&
                  !dragHandle &&
                  "cursor-grab touch-none select-none outline-none focus-visible:ring-2 focus-visible:ring-primary/30",
                tileClassName,
              )}
            >
              {resolved ? (
                <img
                  src={resolved}
                  alt=""
                  draggable={false}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                  <ImagePlus className="h-5 w-5" />
                </div>
              )}
              {sortable && dragHandle && !imageLabel ? (
                <button
                  type="button"
                  data-sort-handle
                  {...sortProps}
                  aria-label="拖动排序"
                  title="拖动排序"
                  onClick={(event) => event.preventDefault()}
                  className="absolute top-1.5 left-1.5 z-10 flex cursor-grab touch-none select-none items-center gap-1 rounded-md border border-white/60 bg-white/60 px-2 py-1 text-[11px] font-medium leading-none text-zinc-700 shadow-sm backdrop-blur-sm transition-colors hover:bg-white/80 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 active:cursor-grabbing"
                >
                  <GripVertical className="h-3.5 w-3.5" />
                  拖动
                </button>
              ) : null}
              {imageLabel ? (
                imageLabelAsHandle ? (
                  <button
                    type="button"
                    data-sort-handle
                    {...sortProps}
                    aria-label={`${imageLabel(index)}，拖动排序`}
                    title="拖动排序；聚焦后可用方向键调整"
                    onClick={(event) => event.preventDefault()}
                    className={cn(
                      "absolute top-1.5 left-1.5 flex max-w-[calc(100%_-_0.75rem)] cursor-grab touch-none select-none items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:cursor-grabbing",
                      showPrimary && index === 0
                        ? "bg-primary text-primary-foreground"
                        : "bg-background/85 text-foreground backdrop-blur",
                    )}
                  >
                    {showPrimary && index === 0 ? (
                      <Star className="h-2.5 w-2.5 shrink-0" />
                    ) : null}
                    <span className="truncate">{imageLabel(index)}</span>
                  </button>
                ) : (
                  <span
                    className={cn(
                      "absolute top-1.5 left-1.5 flex max-w-[calc(100%_-_0.75rem)] items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px]",
                      showPrimary && index === 0
                        ? "bg-primary text-primary-foreground"
                        : "bg-background/85 text-foreground backdrop-blur",
                    )}
                  >
                    {showPrimary && index === 0 ? (
                      <Star className="h-2.5 w-2.5 shrink-0" />
                    ) : null}
                    <span className="truncate">{imageLabel(index)}</span>
                  </span>
                )
              ) : showPrimary && index === 0 ? (
                <span className="absolute top-1.5 left-1.5 flex items-center gap-1 rounded-full bg-primary px-1.5 py-0.5 text-[10px] text-primary-foreground">
                  <Star className="h-2.5 w-2.5" />
                  主图
                </span>
              ) : null}
              {showPrimary && index > 0 ? (
                <button
                  type="button"
                  onClick={() => makePrimary(index)}
                  className="absolute top-1.5 right-1.5 rounded-full bg-background/85 p-1 text-[10px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                  title="设为主图"
                >
                  <Star className="h-2.5 w-2.5" />
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => removeAt(index)}
                className="absolute right-1.5 bottom-1.5 rounded-full bg-destructive/90 p-1 text-destructive-foreground opacity-0 transition-opacity group-hover:opacity-100"
                title="移除图片"
              >
                <Trash2 className="h-2.5 w-2.5" />
              </button>
            </div>
          );
        })}
        {!full ? (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading > 0}
            data-no-sort
            className={cn(
              "flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border bg-muted/20 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground disabled:cursor-not-allowed",
              tileClassName,
            )}
          >
            {uploading > 0 ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <ImagePlus className="h-5 w-5" />
            )}
            <span>{uploading > 0 ? "上传中" : label}</span>
          </button>
        ) : null}
      </div>
      <p className="mt-1.5 text-[11px] text-muted-foreground">
        {hint ??
          `${sortable ? (dragHandle ? (imageLabel ? "拖动图片左上角标签排序；" : "拖动图片上方按钮排序；") : "长按图片拖动排序；") : ""}${showPrimary ? "第一张作为主图；" : ""}最多 ${max} 张；支持 JPG/PNG/WEBP/GIF，单张不超过 5MB。`}
      </p>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        multiple
        className="hidden"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length > 0) handleFiles(files);
        }}
      />
      <ImageCropDialog
        open={cropSource !== null}
        imageUrl={cropSource?.url ?? ""}
        fileName={cropSource?.file.name ?? ""}
        fileType={cropSource?.file.type ?? ""}
        aspect={cropAspect}
        shape="rect"
        onClose={cancelCrop}
        onUseOriginal={() => {
          if (!cropSource) return;
          const file = cropSource.file;
          shiftCrop();
          void uploadFiles([file]);
        }}
        onConfirm={(file) => {
          shiftCrop();
          void uploadFiles([file]);
        }}
      />
    </div>
  );
}
