import { useEffect, useState, type FormEvent } from "react";
import { getErrorMessage } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { MapAnnotationSaveRequest, MapAnnotationVO } from "@/types/api";

interface MapAnnotationDraftDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  coordinate: [number, number] | null;
  onSubmit: (values: MapAnnotationSaveRequest) => Promise<void>;
  submitting?: boolean;
}

export function MapAnnotationDraftDialog({
  open,
  onOpenChange,
  coordinate,
  onSubmit,
  submitting,
}: MapAnnotationDraftDialogProps) {
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setName("");
    setNote("");
    setError("");
  }, [open]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!coordinate) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setError("请填写标注名称");
      return;
    }
    setError("");
    try {
      await onSubmit({
        name: trimmed,
        note: note.trim() || undefined,
        longitude: coordinate[0],
        latitude: coordinate[1],
      });
    } catch (submitError) {
      setError(getErrorMessage(submitError));
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="新增标注点"
      description={
        coordinate
          ? `坐标 ${coordinate[0].toFixed(6)}, ${coordinate[1].toFixed(6)}`
          : undefined
      }
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            取消
          </Button>
          <Button type="submit" form="map-annotation-form" loading={submitting}>
            保存标注
          </Button>
        </>
      }
    >
      <form id="map-annotation-form" className="space-y-3" onSubmit={submit}>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">名称</span>
          <Input
            value={name}
            maxLength={60}
            onChange={(event) => setName(event.target.value)}
            placeholder="例如：客户小区东门"
            data-autofocus
          />
        </label>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">备注</span>
          <Textarea
            value={note}
            maxLength={255}
            onChange={(event) => setNote(event.target.value)}
            placeholder="例如：送货时从东门进入，联系保安登记"
            className="min-h-20"
          />
        </label>
        {error ? <p className="text-xs text-destructive">{error}</p> : null}
      </form>
    </Dialog>
  );
}

interface MapAnnotationDetailDialogProps {
  annotation: MapAnnotationVO | null;
  onOpenChange: (open: boolean) => void;
  onDelete: (annotation: MapAnnotationVO) => Promise<void>;
  deleting?: boolean;
}

export function MapAnnotationDetailDialog({
  annotation,
  onOpenChange,
  onDelete,
  deleting,
}: MapAnnotationDetailDialogProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    setConfirmOpen(false);
  }, [annotation?.id]);

  return (
    <>
      <Dialog
        open={Boolean(annotation)}
        onOpenChange={onOpenChange}
        title={annotation?.name ?? "标注点"}
        description={
          annotation
            ? `${annotation.longitude.toFixed(6)}, ${annotation.latitude.toFixed(6)}`
            : undefined
        }
        size="sm"
        footer={
          <>
            <Button
              variant="destructive"
              className="mr-auto"
              onClick={() => setConfirmOpen(true)}
              disabled={deleting}
            >
              删除标注
            </Button>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              关闭
            </Button>
          </>
        }
      >
        <p className="whitespace-pre-wrap text-sm text-muted-foreground">
          {annotation?.note || "暂无备注"}
        </p>
      </Dialog>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="删除标注点？"
        description={annotation ? `“${annotation.name}”将从你的地图标注中移除。` : ""}
        confirmText="删除"
        destructive
        loading={deleting}
        onConfirm={() => {
          if (annotation) void onDelete(annotation);
        }}
      />
    </>
  );
}
