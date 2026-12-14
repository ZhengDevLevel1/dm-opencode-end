import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImageCropDialog } from "@/components/domain/image-crop-dialog";
import { getErrorMessage } from "@/lib/api-client";
import { resolveImageUrl } from "@/lib/image";
import { fileService } from "@/lib/services";
import { toast } from "@/stores/toast";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

interface ChatImagePickerProps {
  value: string;
  onChange: (url: string) => void;
  disabled?: boolean;
  onUploadingChange?: (uploading: boolean) => void;
}

export function ChatImagePicker({
  value,
  onChange,
  disabled,
  onUploadingChange,
}: ChatImagePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [broken, setBroken] = useState(false);
  const [cropSource, setCropSource] = useState<{ file: File; url: string } | null>(null);
  const resolved = resolveImageUrl(value);

  useEffect(() => {
    setBroken(false);
  }, [value]);

  useEffect(() => {
    if (!cropSource) return;
    return () => URL.revokeObjectURL(cropSource.url);
  }, [cropSource]);

  const upload = async (file: File) => {
    setUploading(true);
    onUploadingChange?.(true);
    try {
      const uploaded = await fileService.uploadImage(file, "service");
      onChange(uploaded.url);
    } catch (error) {
      toast.error("图片上传失败", getErrorMessage(error));
    } finally {
      setUploading(false);
      onUploadingChange?.(false);
    }
  };

  const handleFile = (file: File) => {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      toast.error("图片格式不支持", "请选择 JPG、PNG、WEBP 或 GIF 图片。");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("图片过大", "单张图片不能超过 5MB。");
      return;
    }
    if (file.type === "image/gif") {
      void upload(file);
      return;
    }
    setCropSource({ file, url: URL.createObjectURL(file) });
  };

  const closeCrop = () => setCropSource(null);

  if (value && resolved && !broken) {
    return (
      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-border/60">
        <img
          src={resolved}
          alt="待发送图片"
          className="h-full w-full object-cover"
          onError={() => setBroken(true)}
        />
        <button
          type="button"
          aria-label="移除图片"
          className="absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-foreground/60 text-background transition-colors hover:bg-foreground/80"
          onClick={() => onChange("")}
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    );
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) handleFile(file);
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-16 w-11 shrink-0 rounded-lg"
        aria-label="发送图片"
        title="发送图片"
        disabled={disabled || uploading}
        onClick={() => inputRef.current?.click()}
      >
        {uploading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <ImagePlus className="h-4 w-4" />
        )}
      </Button>
      <ImageCropDialog
        open={cropSource !== null}
        imageUrl={cropSource?.url ?? ""}
        fileName={cropSource?.file.name ?? ""}
        fileType={cropSource?.file.type ?? ""}
        aspect={1}
        onClose={closeCrop}
        onUseOriginal={() => {
          const file = cropSource?.file;
          closeCrop();
          if (file) void upload(file);
        }}
        onConfirm={(file) => {
          closeCrop();
          void upload(file);
        }}
      />
    </>
  );
}
