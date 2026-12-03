import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { getErrorMessage } from "@/lib/api-client";
import { toast } from "@/stores/toast";
import type {
  FlowerMaterialSaveRequest,
  FlowerMaterialVO,
  WrapColorSaveRequest,
  WrapColorVO,
} from "@/types/api";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ImageUpload } from "@/components/domain/image-upload";

interface FlowerFormState {
  name: string;
  latinName: string;
  note: string;
  colorHex: string;
  imageUrl: string;
  enabled: boolean;
  sortOrder: string;
}

interface WrapFormState {
  name: string;
  hex: string;
  ringHex: string;
  description: string;
  enabled: boolean;
  sortOrder: string;
}

const emptyFlowerForm: FlowerFormState = {
  name: "",
  latinName: "",
  note: "",
  colorHex: "#c96b7a",
  imageUrl: "",
  enabled: true,
  sortOrder: "0",
};

const emptyWrapForm: WrapFormState = {
  name: "",
  hex: "#ece7db",
  ringHex: "#cbc2ae",
  description: "",
  enabled: true,
  sortOrder: "0",
};

export function FlowerMaterialDialog({
  open,
  material,
  onOpenChange,
  onSaved,
  onSubmit,
}: {
  open: boolean;
  material: FlowerMaterialVO | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
  onSubmit: (id: number | null, body: FlowerMaterialSaveRequest) => Promise<unknown>;
}) {
  const [form, setForm] = useState<FlowerFormState>(emptyFlowerForm);

  useEffect(() => {
    if (!open) return;
    setForm(
      material
        ? {
            name: material.name,
            latinName: material.latinName ?? "",
            note: material.note ?? "",
            colorHex: material.colorHex ?? "#c96b7a",
            imageUrl: material.imageUrl ?? "",
            enabled: material.enabled,
            sortOrder: String(material.sortOrder ?? 0),
          }
        : emptyFlowerForm,
    );
  }, [open, material]);

  const mutation = useMutation({
    mutationFn: () => {
      const body: FlowerMaterialSaveRequest = {
        name: form.name.trim(),
        latinName: form.latinName.trim() || undefined,
        note: form.note.trim() || undefined,
        colorHex: /^#[0-9a-fA-F]{6}$/.test(form.colorHex) ? form.colorHex : undefined,
        imageUrl: form.imageUrl || undefined,
        enabled: form.enabled ? 1 : 0,
        sortOrder: material?.sortOrder,
      };
      return onSubmit(material?.id ?? null, body);
    },
    onSuccess: () => {
      toast.success(material ? "花材已更新" : "花材已创建");
      onSaved();
      onOpenChange(false);
    },
    onError: (error) => toast.error("保存花材失败", getErrorMessage(error)),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={material ? "编辑花材" : "新增花材"}
      description="花材名称需保持唯一，停用后不影响历史订单与规格。"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            size="sm"
            loading={mutation.isPending}
            disabled={!form.name.trim()}
            onClick={() => mutation.mutate()}
          >
            保存
          </Button>
        </div>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label>花材图片</Label>
          <div className="flex flex-wrap items-center gap-4">
            <ImageUpload
              value={form.imageUrl}
              onChange={(url) => setForm((current) => ({ ...current, imageUrl: url }))}
              category="flower"
              cropAspect={1}
              className="h-28 w-28"
              actionLabel="上传花材图片"
              title="上传并裁剪花材图片"
            />
            <div className="max-w-xs text-[11px] leading-5 text-muted-foreground">
              <p>上传后会进入正方形裁剪，可拖动和缩放。</p>
              <p className="mt-1">建议使用干净背景的单枝花材特写，商品详情会按规格展示。</p>
            </div>
          </div>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="flower-name">花材名称 *</Label>
          <Input
            id="flower-name"
            value={form.name}
            maxLength={50}
            placeholder="例如：粉荔枝玫瑰"
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="flower-latin">拉丁学名</Label>
          <Input
            id="flower-latin"
            value={form.latinName}
            maxLength={80}
            placeholder="Rosa 'Lychee'"
            onChange={(event) =>
              setForm((current) => ({ ...current, latinName: event.target.value }))
            }
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="flower-color">代表色</Label>
          <div className="flex gap-2">
            <input
              id="flower-color-picker"
              type="color"
              value={/^#[0-9a-fA-F]{6}$/.test(form.colorHex) ? form.colorHex : "#c96b7a"}
              onChange={(event) =>
                setForm((current) => ({ ...current, colorHex: event.target.value }))
              }
              className="h-9 w-10 cursor-pointer rounded-md border border-border bg-transparent p-1"
              aria-label="选择花材代表色"
            />
            <Input
              id="flower-color"
              value={form.colorHex}
              maxLength={7}
              onChange={(event) =>
                setForm((current) => ({ ...current, colorHex: event.target.value }))
              }
            />
          </div>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="flower-note">花材说明</Label>
          <Textarea
            id="flower-note"
            value={form.note}
            maxLength={200}
            rows={3}
            placeholder="花头尺寸、香气、开放度等"
            onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))}
          />
        </div>
        <div className="flex items-end justify-between gap-3 pb-1 sm:col-span-2">
          <div>
            <Label>启用</Label>
            <p className="mt-1 text-[11px] text-muted-foreground">停用后商品详情不再展示</p>
          </div>
          <Switch
            checked={form.enabled}
            onCheckedChange={(enabled) => setForm((current) => ({ ...current, enabled }))}
            label="启用花材"
          />
        </div>
      </div>
    </Dialog>
  );
}

export function WrapColorDialog({
  open,
  color,
  onOpenChange,
  onSaved,
  onSubmit,
}: {
  open: boolean;
  color: WrapColorVO | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
  onSubmit: (id: number | null, body: WrapColorSaveRequest) => Promise<unknown>;
}) {
  const [form, setForm] = useState<WrapFormState>(emptyWrapForm);

  useEffect(() => {
    if (!open) return;
    setForm(
      color
        ? {
            name: color.name,
            hex: color.hex,
            ringHex: color.ringHex ?? "",
            description: color.description ?? "",
            enabled: color.enabled,
            sortOrder: String(color.sortOrder ?? 0),
          }
        : emptyWrapForm,
    );
  }, [open, color]);

  const mutation = useMutation({
    mutationFn: () => {
      const body: WrapColorSaveRequest = {
        name: form.name.trim(),
        hex: form.hex,
        ringHex: form.ringHex || undefined,
        description: form.description.trim() || undefined,
        enabled: form.enabled ? 1 : 0,
        sortOrder: color?.sortOrder,
      };
      return onSubmit(color?.id ?? null, body);
    },
    onSuccess: () => {
      toast.success(color ? "包装色系已更新" : "包装色系已创建");
      onSaved();
      onOpenChange(false);
    },
    onError: (error) => toast.error("保存包装色系失败", getErrorMessage(error)),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={color ? "编辑包装色系" : "新增包装色系"}
      description="主色与描边色用于商品详情色板展示，名称需保持唯一。"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            size="sm"
            loading={mutation.isPending}
            disabled={!form.name.trim() || !/^#[0-9a-fA-F]{6}$/.test(form.hex)}
            onClick={() => mutation.mutate()}
          >
            保存
          </Button>
        </div>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="wrap-name">色系名称 *</Label>
          <Input
            id="wrap-name"
            value={form.name}
            maxLength={50}
            placeholder="例如：雾面米白"
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
          />
        </div>
        <div className="space-y-1.5">
          <Label>主色 *</Label>
          <div className="flex gap-2">
            <input
              type="color"
              value={/^#[0-9a-fA-F]{6}$/.test(form.hex) ? form.hex : "#ece7db"}
              onChange={(event) => setForm((current) => ({ ...current, hex: event.target.value }))}
              className="h-9 w-10 cursor-pointer rounded-md border border-border bg-transparent p-1"
              aria-label="选择包装主色"
            />
            <Input
              value={form.hex}
              maxLength={7}
              onChange={(event) => setForm((current) => ({ ...current, hex: event.target.value }))}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>描边色</Label>
          <div className="flex gap-2">
            <input
              type="color"
              value={/^#[0-9a-fA-F]{6}$/.test(form.ringHex) ? form.ringHex : "#cbc2ae"}
              onChange={(event) =>
                setForm((current) => ({ ...current, ringHex: event.target.value }))
              }
              className="h-9 w-10 cursor-pointer rounded-md border border-border bg-transparent p-1"
              aria-label="选择包装描边色"
            />
            <Input
              value={form.ringHex}
              maxLength={7}
              placeholder="可选"
              onChange={(event) =>
                setForm((current) => ({ ...current, ringHex: event.target.value }))
              }
            />
          </div>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="wrap-description">包装说明</Label>
          <Textarea
            id="wrap-description"
            value={form.description}
            maxLength={200}
            rows={3}
            placeholder="哑光、缎带、质感等"
            onChange={(event) =>
              setForm((current) => ({ ...current, description: event.target.value }))
            }
          />
        </div>
        <div className="flex items-end justify-between gap-3 pb-1 sm:col-span-2">
          <div>
            <Label>启用</Label>
            <p className="mt-1 text-[11px] text-muted-foreground">停用后商品详情不再展示</p>
          </div>
          <Switch
            checked={form.enabled}
            onCheckedChange={(enabled) => setForm((current) => ({ ...current, enabled }))}
            label="启用包装色系"
          />
        </div>
      </div>
    </Dialog>
  );
}
