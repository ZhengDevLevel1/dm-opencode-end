import { useState, type KeyboardEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useReducedMotion } from "framer-motion";
import { Eye, Flower2, Palette, Pencil, Plus, Trash2 } from "lucide-react";
import { staffService } from "@/lib/services";
import { queryKeys } from "@/lib/query-keys";
import { invalidateCatalogQueries } from "@/lib/query-invalidation";
import { getErrorMessage } from "@/lib/api-client";
import { resolveImageUrl } from "@/lib/image";
import { formatDateTime } from "@/lib/format";
import { useLongPressSort } from "@/hooks/use-long-press-sort";
import { useStaffMenuAccess } from "@/hooks/use-staff-menu";
import { toast } from "@/stores/toast";
import { cn } from "@/lib/cn";
import type { FlowerMaterialVO, WrapColorVO } from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  FlowerMaterialDialog,
  WrapColorDialog,
} from "@/components/domain/catalog-editor-dialogs";

type SortableItemProps = {
  tabIndex: number;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
};

export function StaffCatalogPage() {
  const queryClient = useQueryClient();
  const reduceMotion = useReducedMotion();
  const access = useStaffMenuAccess("staff.catalog");
  const canCreate = access.can("CREATE");
  const canUpdate = access.can("UPDATE");
  const canDelete = access.can("DELETE");
  const [tab, setTab] = useState("flower");
  const [flowerEditor, setFlowerEditor] = useState<{
    open: boolean;
    material: FlowerMaterialVO | null;
  }>({ open: false, material: null });
  const [wrapEditor, setWrapEditor] = useState<{
    open: boolean;
    color: WrapColorVO | null;
  }>({ open: false, color: null });
  const [viewingFlower, setViewingFlower] = useState<FlowerMaterialVO | null>(null);
  const [viewingWrap, setViewingWrap] = useState<WrapColorVO | null>(null);
  const [deletingFlower, setDeletingFlower] = useState<FlowerMaterialVO | null>(null);
  const [deletingWrap, setDeletingWrap] = useState<WrapColorVO | null>(null);

  const flowers = useQuery({
    queryKey: queryKeys.staffFlowerMaterials,
    queryFn: staffService.flowerMaterials,
  });
  const wraps = useQuery({
    queryKey: queryKeys.staffWrapColors,
    queryFn: staffService.wrapColors,
  });

  const invalidateCatalog = () => invalidateCatalogQueries(queryClient);

  const reorderFlowers = useMutation({
    mutationFn: async (ordered: FlowerMaterialVO[]) => {
      await Promise.all(
        ordered.map((material, index) =>
          staffService.updateFlowerMaterial(material.id, {
            name: material.name,
            latinName: material.latinName,
            note: material.note,
            colorHex: material.colorHex,
            imageUrl: material.imageUrl,
            enabled: material.enabled ? 1 : 0,
            sortOrder: (index + 1) * 10,
          }),
        ),
      );
    },
    onMutate: async (ordered) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.staffFlowerMaterials });
      const previous = queryClient.getQueryData<FlowerMaterialVO[]>(
        queryKeys.staffFlowerMaterials,
      );
      queryClient.setQueryData(queryKeys.staffFlowerMaterials, ordered);
      return { previous };
    },
    onSuccess: () => {
      toast.success("花材顺序已更新");
      invalidateCatalog();
    },
    onError: (error, _ordered, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.staffFlowerMaterials, context.previous);
      }
      toast.error("调整花材顺序失败", getErrorMessage(error));
    },
  });

  const reorderWraps = useMutation({
    mutationFn: async (ordered: WrapColorVO[]) => {
      await Promise.all(
        ordered.map((color, index) =>
          staffService.updateWrapColor(color.id, {
            name: color.name,
            hex: color.hex,
            ringHex: color.ringHex,
            description: color.description,
            enabled: color.enabled ? 1 : 0,
            sortOrder: (index + 1) * 10,
          }),
        ),
      );
    },
    onMutate: async (ordered) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.staffWrapColors });
      const previous = queryClient.getQueryData<WrapColorVO[]>(queryKeys.staffWrapColors);
      queryClient.setQueryData(queryKeys.staffWrapColors, ordered);
      return { previous };
    },
    onSuccess: () => {
      toast.success("包装色系顺序已更新");
      invalidateCatalog();
    },
    onError: (error, _ordered, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.staffWrapColors, context.previous);
      }
      toast.error("调整包装色系顺序失败", getErrorMessage(error));
    },
  });

  const deleteFlower = useMutation({
    mutationFn: (material: FlowerMaterialVO) =>
      staffService.deleteFlowerMaterial(material.id),
    onSuccess: (_, material) => {
      toast.success("花材已删除", material.name);
      setDeletingFlower(null);
      invalidateCatalog();
    },
    onError: (error) => toast.error("删除花材失败", getErrorMessage(error)),
  });

  const deleteWrap = useMutation({
    mutationFn: (color: WrapColorVO) => staffService.deleteWrapColor(color.id),
    onSuccess: (_, color) => {
      toast.success("包装色系已删除", color.name);
      setDeletingWrap(null);
      invalidateCatalog();
    },
    onError: (error) => toast.error("删除包装色系失败", getErrorMessage(error)),
  });

  const flowerSort = useLongPressSort({
    items: flowers.data ?? [],
    group: "staff-flower",
    disabled: !canUpdate || reorderFlowers.isPending,
    animation: reduceMotion ? 0 : 260,
    onCommit: (ordered) => reorderFlowers.mutate(ordered),
  });

  const wrapSort = useLongPressSort({
    items: wraps.data ?? [],
    group: "staff-wrap",
    disabled: !canUpdate || reorderWraps.isPending,
    animation: reduceMotion ? 0 : 260,
    onCommit: (ordered) => reorderWraps.mutate(ordered),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">花材与包装</h1>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-muted-foreground">
            查看、新增和编辑门店共用的花材库与包装色系。商品详情、规格选择和结算页会实时读取这里的启用内容。
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-muted/30 px-3 py-1.5 text-[0.6875rem] text-muted-foreground">
          <Flower2 className="h-3.5 w-3.5" /> 全门店共用
        </span>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="h-auto">
          <TabsTrigger value="flower">
            <Flower2 className="mr-1.5 inline h-3.5 w-3.5" />
            花材库
          </TabsTrigger>
          <TabsTrigger value="wrap">
            <Palette className="mr-1.5 inline h-3.5 w-3.5" />
            包装色系
          </TabsTrigger>
        </TabsList>

        <TabsContent value="flower" className="mt-4">
          <section className="ui-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-5 py-3.5">
              <div>
                <h2 className="text-base font-semibold tracking-tight">花材库</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  共 {flowers.data?.length ?? 0} 种花材，停用后不会出现在商品详情中；长按行可拖动排序。
                </p>
              </div>
              {canCreate ? (
                <Button size="sm" onClick={() => setFlowerEditor({ open: true, material: null })}>
                  <Plus className="h-3.5 w-3.5" />
                  新增花材
                </Button>
              ) : null}
            </div>
            {flowers.isLoading ? (
              <div className="space-y-2 p-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-16 w-full" />
                ))}
              </div>
            ) : flowers.isError ? (
              <ErrorState
                compact
                className="m-4"
                description="花材列表加载失败。"
                onRetry={() => void flowers.refetch()}
              />
            ) : (flowers.data?.length ?? 0) === 0 ? (
              <EmptyState
                className="m-4"
                icon={Flower2}
                title="还没有花材"
                description="先添加玫瑰、尤加利等常用花材。"
                bare
                action={
                  canCreate ? (
                    <Button size="sm" onClick={() => setFlowerEditor({ open: true, material: null })}>
                      <Plus className="h-3.5 w-3.5" />
                      新增花材
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <ul {...flowerSort.getGroupProps()} className="divide-y divide-border/60">
                {flowerSort.items.map((material) => (
                  <FlowerMaterialRow
                    key={material.id}
                    material={material}
                    sortProps={flowerSort.getItemProps(material.id)}
                    onView={() => setViewingFlower(material)}
                    onEdit={() => setFlowerEditor({ open: true, material })}
                    canEdit={canUpdate}
                    canDelete={canDelete}
                    onDelete={() => setDeletingFlower(material)}
                  />
                ))}
              </ul>
            )}
          </section>
        </TabsContent>

        <TabsContent value="wrap" className="mt-4">
          <section className="ui-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-5 py-3.5">
              <div>
                <h2 className="text-base font-semibold tracking-tight">包装色系</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  共 {wraps.data?.length ?? 0} 种色系，商品详情展示所有启用色系；长按卡片可拖动排序。
                </p>
              </div>
              {canCreate ? (
                <Button size="sm" onClick={() => setWrapEditor({ open: true, color: null })}>
                  <Plus className="h-3.5 w-3.5" />
                  新增色系
                </Button>
              ) : null}
            </div>
            {wraps.isLoading ? (
              <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }).map((_, index) => (
                  <Skeleton key={index} className="h-28 w-full" />
                ))}
              </div>
            ) : wraps.isError ? (
              <ErrorState
                compact
                className="m-4"
                description="包装色系列表加载失败。"
                onRetry={() => void wraps.refetch()}
              />
            ) : (wraps.data?.length ?? 0) === 0 ? (
              <EmptyState
                className="m-4"
                icon={Palette}
                title="还没有包装色系"
                description="添加雾面米白、墨黑等常用包装色。"
                bare
                action={
                  canCreate ? (
                    <Button size="sm" onClick={() => setWrapEditor({ open: true, color: null })}>
                      <Plus className="h-3.5 w-3.5" />
                      新增色系
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div
                {...wrapSort.getGroupProps()}
                className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3"
              >
                {wrapSort.items.map((color) => (
                  <WrapColorCard
                    key={color.id}
                    color={color}
                    sortProps={wrapSort.getItemProps(color.id)}
                    onView={() => setViewingWrap(color)}
                    onEdit={() => setWrapEditor({ open: true, color })}
                    canEdit={canUpdate}
                    canDelete={canDelete}
                    onDelete={() => setDeletingWrap(color)}
                  />
                ))}
              </div>
            )}
          </section>
        </TabsContent>
      </Tabs>

      <FlowerMaterialDialog
        open={flowerEditor.open}
        material={flowerEditor.material}
        onOpenChange={(open) =>
          setFlowerEditor({ open, material: open ? flowerEditor.material : null })
        }
        onSaved={invalidateCatalog}
        onSubmit={(id, body) =>
          id ? staffService.updateFlowerMaterial(id, body) : staffService.createFlowerMaterial(body)
        }
      />
      <WrapColorDialog
        open={wrapEditor.open}
        color={wrapEditor.color}
        onOpenChange={(open) => setWrapEditor({ open, color: open ? wrapEditor.color : null })}
        onSaved={invalidateCatalog}
        onSubmit={(id, body) =>
          id ? staffService.updateWrapColor(id, body) : staffService.createWrapColor(body)
        }
      />
      <FlowerMaterialViewDialog
        material={viewingFlower}
        onOpenChange={(open) => {
          if (!open) setViewingFlower(null);
        }}
      />
      <WrapColorViewDialog
        color={viewingWrap}
        onOpenChange={(open) => {
          if (!open) setViewingWrap(null);
        }}
      />
      <ConfirmDialog
        open={Boolean(deletingFlower)}
        onOpenChange={(open) => {
          if (!open) setDeletingFlower(null);
        }}
        title={`删除花材「${deletingFlower?.name ?? ""}」？`}
        description="删除后商品编辑与商品详情不再展示该花材，历史商品快照不受影响。"
        confirmText="删除花材"
        destructive
        loading={deleteFlower.isPending}
        onConfirm={() => {
          if (deletingFlower) deleteFlower.mutate(deletingFlower);
        }}
      />
      <ConfirmDialog
        open={Boolean(deletingWrap)}
        onOpenChange={(open) => {
          if (!open) setDeletingWrap(null);
        }}
        title={`删除包装色系「${deletingWrap?.name ?? ""}」？`}
        description="删除后商品选择与商品详情不再展示该包装色系，历史商品快照不受影响。"
        confirmText="删除色系"
        destructive
        loading={deleteWrap.isPending}
        onConfirm={() => {
          if (deletingWrap) deleteWrap.mutate(deletingWrap);
        }}
      />
    </div>
  );
}

function FlowerMaterialRow({
  material,
  sortProps,
  onView,
  onEdit,
  canEdit,
  canDelete,
  onDelete,
}: {
  material: FlowerMaterialVO;
  sortProps: SortableItemProps;
  onView: () => void;
  onEdit: () => void;
  canEdit: boolean;
  canDelete: boolean;
  onDelete: () => void;
}) {
  const image = resolveImageUrl(material.imageUrl);

  return (
    <li
      data-sortable-id={material.id}
      {...sortProps}
      title="长按整行拖动排序；聚焦后可用方向键调整"
      className={cn(
        "flex cursor-grab touch-none flex-wrap items-center gap-3 px-5 py-3.5 outline-none transition-[background-color,box-shadow] select-none focus-visible:ring-2 focus-visible:ring-primary/30",
        !material.enabled && "opacity-70",
      )}
    >
      {image ? (
        <img
          src={image}
          alt={material.name}
          className="h-11 w-11 shrink-0 rounded-xl border border-border/60 object-cover"
        />
      ) : (
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border/60"
          style={{ background: material.colorHex || "#d8c7b8" }}
        >
          <Flower2 className="h-4 w-4 text-white/70" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium">{material.name}</span>
          {material.latinName ? (
            <span className="text-[11px] text-muted-foreground italic">{material.latinName}</span>
          ) : null}
          <Badge variant={material.enabled ? "success" : "secondary"}>
            {material.enabled ? "启用中" : "已停用"}
          </Badge>
        </div>
        <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
          {material.note || "暂无说明"}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground tabular">
          <span>代表色 {material.colorHex || "—"}</span>
          <span>排序 {material.sortOrder ?? 0}</span>
          <span>更新于 {formatDateTime(material.updatedAt)}</span>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="sm" className="h-8 px-2 text-[11px]" onClick={onView}>
          <Eye className="h-3.5 w-3.5" />
          查看
        </Button>
        {canEdit ? (
          <Button variant="ghost" size="sm" className="h-8 px-2 text-[11px]" onClick={onEdit}>
            <Pencil className="h-3.5 w-3.5" />
            编辑
          </Button>
        ) : null}
        {canDelete ? (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-[11px] text-destructive hover:text-destructive"
            onClick={onDelete}
          >
            <Trash2 className="h-3.5 w-3.5" />
            删除
          </Button>
        ) : null}
      </div>
    </li>
  );
}

function WrapColorCard({
  color,
  sortProps,
  onView,
  onEdit,
  canEdit,
  canDelete,
  onDelete,
}: {
  color: WrapColorVO;
  sortProps: SortableItemProps;
  onView: () => void;
  onEdit: () => void;
  canEdit: boolean;
  canDelete: boolean;
  onDelete: () => void;
}) {
  return (
    <article
      data-sortable-id={color.id}
      {...sortProps}
      title="长按整张卡片拖动排序；聚焦后可用方向键调整"
      className={cn(
        "flex cursor-grab touch-none items-start gap-3 rounded-xl border border-border/60 p-4 outline-none transition-[border-color,background-color,box-shadow] select-none focus-visible:ring-2 focus-visible:ring-primary/30",
        !color.enabled && "opacity-70",
      )}
    >
      <span
        className="h-12 w-12 shrink-0 rounded-full"
        style={{
          background: color.hex,
          boxShadow: `inset 0 0 0 1px ${color.ringHex || color.hex}`,
        }}
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium">{color.name}</span>
          <Badge variant={color.enabled ? "success" : "secondary"}>
            {color.enabled ? "启用中" : "已停用"}
          </Badge>
        </div>
        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
          {color.description || "暂无说明"}
        </p>
        <p className="mt-1 text-[11px] text-muted-foreground tabular">
          {color.hex}
          {color.ringHex ? ` / ${color.ringHex}` : ""}
        </p>
        <div className="mt-2 flex items-center gap-1">
          <Button variant="ghost" size="sm" className="h-7 px-2 text-[11px]" onClick={onView}>
            <Eye className="h-3.5 w-3.5" />
            查看
          </Button>
          {canEdit ? (
            <Button variant="ghost" size="sm" className="h-7 px-2 text-[11px]" onClick={onEdit}>
              <Pencil className="h-3.5 w-3.5" />
              编辑
            </Button>
          ) : null}
          {canDelete ? (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-[11px] text-destructive hover:text-destructive"
              onClick={onDelete}
            >
              <Trash2 className="h-3.5 w-3.5" />
              删除
            </Button>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function FlowerMaterialViewDialog({
  material,
  onOpenChange,
}: {
  material: FlowerMaterialVO | null;
  onOpenChange: (open: boolean) => void;
}) {
  const image = resolveImageUrl(material?.imageUrl);

  return (
    <Dialog
      open={Boolean(material)}
      onOpenChange={onOpenChange}
      title="花材详情"
      description="查看花材的基础信息与启用状态。"
      footer={
        <div className="flex justify-end">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            关闭
          </Button>
        </div>
      }
    >
      {material ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            {image ? (
              <img
                src={image}
                alt={material.name}
                className="h-36 w-full rounded-xl border border-border/60 object-cover"
              />
            ) : (
              <div
                className="flex h-36 w-full items-center justify-center rounded-xl border border-border/60"
                style={{ background: material.colorHex || "#d8c7b8" }}
              >
                <Flower2 className="h-8 w-8 text-white/70" />
              </div>
            )}
          </div>
          <ViewField label="花材名称" value={material.name} />
          <ViewField label="拉丁学名" value={material.latinName || "—"} />
          <ViewField label="代表色" value={material.colorHex || "—"} />
          <ViewField label="启用状态" value={material.enabled ? "启用中" : "已停用"} />
          <ViewField label="排序" value={String(material.sortOrder ?? 0)} />
          <ViewField label="更新时间" value={formatDateTime(material.updatedAt)} />
          <div className="sm:col-span-2">
            <Label>花材说明</Label>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {material.note || "暂无说明"}
            </p>
          </div>
        </div>
      ) : null}
    </Dialog>
  );
}

function WrapColorViewDialog({
  color,
  onOpenChange,
}: {
  color: WrapColorVO | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog
      open={Boolean(color)}
      onOpenChange={onOpenChange}
      title="包装色系详情"
      description="查看包装色系的主色、描边色与启用状态。"
      footer={
        <div className="flex justify-end">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            关闭
          </Button>
        </div>
      }
    >
      {color ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-center gap-4 rounded-xl border border-border/60 p-4 sm:col-span-2">
            <span
              className="h-16 w-16 shrink-0 rounded-full"
              style={{
                background: color.hex,
                boxShadow: `inset 0 0 0 1px ${color.ringHex || color.hex}`,
              }}
            />
            <div>
              <p className="text-sm font-medium">{color.name}</p>
              <p className="mt-1 text-xs text-muted-foreground tabular">
                {color.hex}
                {color.ringHex ? ` / ${color.ringHex}` : ""}
              </p>
            </div>
          </div>
          <ViewField label="色系名称" value={color.name} />
          <ViewField label="启用状态" value={color.enabled ? "启用中" : "已停用"} />
          <ViewField label="主色" value={color.hex} />
          <ViewField label="描边色" value={color.ringHex || "—"} />
          <ViewField label="排序" value={String(color.sortOrder ?? 0)} />
          <ViewField label="更新时间" value={formatDateTime(color.updatedAt)} />
          <div className="sm:col-span-2">
            <Label>包装说明</Label>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {color.description || "暂无说明"}
            </p>
          </div>
        </div>
      ) : null}
    </Dialog>
  );
}

function ViewField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <Label>{label}</Label>
      <p className="mt-1 text-sm">{value}</p>
    </div>
  );
}
