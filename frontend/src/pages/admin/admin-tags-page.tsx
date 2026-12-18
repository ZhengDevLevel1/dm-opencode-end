import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LayoutGroup, motion, useReducedMotion } from "framer-motion";
import {
  CalendarDays,
  Check,
  Flower2,
  GripVertical,
  Heart,
  Home,
  LayoutGrid,
  Pencil,
  Plus,
  SlidersHorizontal,
  Tag,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLongPressSort } from "@/hooks/use-long-press-sort";
import { Dialog } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { ListSearch } from "@/components/ui/list-search";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { getErrorMessage } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import { adminService, staffService } from "@/lib/services";
import { useStaffMenuAccess } from "@/hooks/use-staff-menu";
import { cn } from "@/lib/cn";
import { SPRING_LAYOUT } from "@/lib/motion";
import { toast } from "@/stores/toast";
import type { TagOptionVO, TagType } from "@/types/api";

const TYPE_META: Record<
  TagType,
  {
    key: "categories" | "occasions" | "festivals" | "flowerMeanings";
    label: string;
    hint: string;
    icon: LucideIcon;
  }
> = {
  CATEGORY: {
    key: "categories",
    label: "品类标签",
    hint: "商品所属的大类，例如玫瑰、百合、绿植；同时决定首页「按品类挑花」的展示。",
    icon: LayoutGrid,
  },
  OCCASION: {
    key: "occasions",
    label: "场景标签",
    hint: "商品适合的使用场景，例如表白、生日、乔迁；可配置首页场景标签展示。",
    icon: Heart,
  },
  FESTIVAL: {
    key: "festivals",
    label: "节日标签",
    hint: "商品适合的节日节点，例如情人节、母亲节、春节。",
    icon: CalendarDays,
  },
  MEANING: {
    key: "flowerMeanings",
    label: "花语标签",
    hint: "商品表达的花语短句，参与推荐内容相似度计算。",
    icon: Flower2,
  },
};

const EMPTY_TAGS: TagOptionVO[] = [];

type HomeDraftItem = { id: number; name: string; visible: boolean };

export function AdminTagsPage({ mode = "admin" }: { mode?: "admin" | "staff" }) {
  const queryClient = useQueryClient();
  const staffMode = mode === "staff";
  const access = useStaffMenuAccess("staff.tags");
  const canCreate = !staffMode || access.can("CREATE");
  const canUpdate = !staffMode || access.can("UPDATE");
  const canDelete = !staffMode || access.can("DELETE");
  const [activeType, setActiveType] = useState<TagType>("CATEGORY");
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TagOptionVO | null>(null);
  const [maxCount, setMaxCount] = useState("8");
  const [tagKeyword, setTagKeyword] = useState("");
  const [homeDraft, setHomeDraft] = useState<HomeDraftItem[]>([]);
  const homeDraftTypeRef = useRef<TagType | null>(null);

  const meta = TYPE_META[activeType];
  const isCategory = activeType === "CATEGORY";
  const supportsHome = activeType === "CATEGORY" || activeType === "OCCASION";
  const overview = useQuery({
    queryKey: staffMode ? queryKeys.staffTags : queryKeys.adminTags,
    queryFn: staffMode ? staffService.tagOverview : adminService.tagOverview,
  });
  const tags = overview.data?.[meta.key] ?? EMPTY_TAGS;
  const currentMax = isCategory
    ? 0
    : overview.data?.maxCounts?.[
        activeType === "OCCASION"
          ? "occasions"
          : activeType === "FESTIVAL"
            ? "festivals"
            : "flowerMeanings"
      ] ?? 8;

  useEffect(() => {
    setMaxCount(String(currentMax));
  }, [currentMax, activeType]);

  const filteredTags = useMemo(() => {
    const search = tagKeyword.trim().toLowerCase();
    if (!search) return tags;
    return tags.filter((tag) => tag.name.toLowerCase().includes(search));
  }, [tags, tagKeyword]);

  useEffect(() => {
    setTagKeyword("");
  }, [activeType]);

  const orderedTags = useMemo(
    () => [...tags].sort((a, b) => (a.homeSortOrder ?? 0) - (b.homeSortOrder ?? 0)),
    [tags],
  );

  const homeDirty =
    homeDraft.length !== orderedTags.length ||
    homeDraft.some((item, index) => {
      const tag = orderedTags[index];
      return !tag || tag.id !== item.id || (tag.homeVisible !== false) !== item.visible;
    });

  useEffect(() => {
    const typeChanged = homeDraftTypeRef.current !== activeType;
    const needsInitialSync = homeDraft.length === 0 && orderedTags.length > 0;
    if (!typeChanged && homeDirty && !needsInitialSync) return;
    homeDraftTypeRef.current = activeType;
    setHomeDraft(
      orderedTags.map((tag) => ({
        id: tag.id,
        name: tag.name,
        visible: tag.homeVisible !== false,
      })),
    );
  }, [activeType, homeDirty, homeDraft.length, orderedTags]);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.adminTags });
    void queryClient.invalidateQueries({ queryKey: queryKeys.staffTags });
    void queryClient.invalidateQueries({ queryKey: queryKeys.dict });
  };

  const addMutation = useMutation({
    mutationFn: () =>
      staffMode
        ? staffService.createTag(activeType, newName.trim())
        : adminService.createTag(activeType, newName.trim()),
    onSuccess: () => {
      setNewName("");
      toast.success("标签已添加", `已加入${meta.label}。`);
      refresh();
    },
    onError: (error) => toast.error("添加标签失败", getErrorMessage(error)),
  });

  const renameMutation = useMutation({
    mutationFn: () =>
      staffMode
        ? staffService.renameTag(editing!.id, editing!.name.trim())
        : adminService.renameTag(editing!.id, editing!.name.trim()),
    onSuccess: () => {
      setEditing(null);
      toast.success("标签已更新");
      refresh();
    },
    onError: (error) => toast.error("更新标签失败", getErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      staffMode ? staffService.deleteTag(id) : adminService.deleteTag(id),
    onSuccess: () => {
      setDeleteTarget(null);
      toast.success("标签已删除");
      refresh();
    },
    onError: (error) => toast.error("删除标签失败", getErrorMessage(error)),
  });

  const maxMutation = useMutation({
    mutationFn: () =>
      staffMode
        ? staffService.updateTagMaxCount(activeType, Number(maxCount))
        : adminService.updateTagMaxCount(activeType, Number(maxCount)),
    onSuccess: () => {
      toast.success("上限已保存", `${meta.label}最多可选 ${maxCount} 个。`);
      refresh();
    },
    onError: (error) => toast.error("保存上限失败", getErrorMessage(error)),
  });

  const homeMutation = useMutation({
    mutationFn: () =>
      (staffMode ? staffService : adminService).updateTagHomeDisplay(
        activeType,
        homeDraft.map((item) => ({ id: item.id, visible: item.visible })),
      ),
    onSuccess: () => {
      toast.success("首页展示已保存", `${meta.label}的展示与顺序已更新。`);
      refresh();
    },
    onError: (error) => toast.error("保存首页展示失败", getErrorMessage(error)),
  });

  const counts = useMemo(
    () => ({
      CATEGORY: overview.data?.categories?.length ?? 0,
      OCCASION: overview.data?.occasions?.length ?? 0,
      FESTIVAL: overview.data?.festivals?.length ?? 0,
      MEANING: overview.data?.flowerMeanings?.length ?? 0,
    }),
    [overview.data],
  );

  const toggleHomeItem = (id: number, visible: boolean) => {
    setHomeDraft((current) =>
      current.map((item) => (item.id === id ? { ...item, visible } : item)),
    );
  };

  const sendAdd = () => {
    const name = newName.trim();
    if (!name) {
      toast.info("请输入标签名称");
      return;
    }
    if (name.length > 30) {
      toast.info("标签名称不能超过 30 个字符");
      return;
    }
    addMutation.mutate();
  };

  const sendRename = () => {
    if (!editing) return;
    const name = editing.name.trim();
    if (!name) {
      toast.info("标签名称不能为空");
      return;
    }
    if (name.length > 30) {
      toast.info("标签名称不能超过 30 个字符");
      return;
    }
    renameMutation.mutate();
  };

  const maxInvalid =
    !/^\d+$/.test(maxCount) || Number(maxCount) < 1 || Number(maxCount) > 30;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            {staffMode ? "标签维护" : "标签管理"}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {staffMode
              ? "维护商品可选的品类、场景、节日与花语标签，并配置首页品类与场景展示，操作范围由管理员配置。"
              : "维护商品可选的品类、场景、节日与花语标签，并配置首页品类与场景展示。"}
          </p>
        </div>
        <TagTypeSwitch value={activeType} counts={counts} onChange={setActiveType} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="ui-card p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <meta.icon className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold">{meta.label}</h2>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                  {meta.hint}
                </p>
              </div>
            </div>
            <span className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] text-muted-foreground">
              {tagKeyword.trim()
                ? `筛选 ${filteredTags.length} / ${tags.length} 个`
                : `共 ${tags.length} 个`}
            </span>
          </div>

          {canCreate ? (
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Input
                value={newName}
                maxLength={30}
                aria-label={`新增${meta.label}`}
                placeholder={`新增${meta.label}`}
                onChange={(event) => setNewName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    sendAdd();
                  }
                }}
              />
              <Button
                type="button"
                className="shrink-0"
                loading={addMutation.isPending}
                onClick={sendAdd}
              >
                <Plus className="h-4 w-4" />
                添加
              </Button>
            </div>
          ) : null}

          <div className="mt-5 border-t border-border/70 pt-4">
            {!overview.isLoading && !overview.isError && tags.length > 0 ? (
              <ListSearch
                value={tagKeyword}
                onChange={setTagKeyword}
                placeholder={`搜索${meta.label}`}
                aria-label={`搜索${meta.label}`}
                containerClassName="mb-3"
              />
            ) : null}
            {overview.isLoading ? (
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: 8 }).map((_, index) => (
                  <Skeleton key={index} className="h-8 w-20 rounded-lg" />
                ))}
              </div>
            ) : overview.isError ? (
              <ErrorState
                description={getErrorMessage(overview.error)}
                onRetry={() => void overview.refetch()}
              />
            ) : tags.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
                还没有{meta.label}，在上方输入名称添加第一个。
              </p>
            ) : filteredTags.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border px-4 py-8 text-center">
                <p className="text-xs text-muted-foreground">
                  没有匹配“{tagKeyword.trim()}”的{meta.label}。
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2"
                  onClick={() => setTagKeyword("")}
                >
                  清空搜索
                </Button>
              </div>
            ) : (
              <div className="flex max-h-80 flex-wrap content-start gap-2 overflow-y-auto overscroll-contain pr-1">
                {filteredTags.map((tag) => (
                  <TagChip
                    key={tag.id}
                    tag={tag}
                    editing={editing}
                    onStartEdit={(target) => setEditing({ id: target.id, name: target.name })}
                    onEditName={(name) =>
                      setEditing((current) => (current ? { ...current, name } : current))
                    }
                    onCancelEdit={() => setEditing(null)}
                    onSaveEdit={sendRename}
                    saving={renameMutation.isPending}
                    canEdit={canUpdate}
                    canDelete={canDelete}
                    onDelete={() => setDeleteTarget(tag)}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        <aside className="space-y-4">
          {supportsHome ? (
            <HomeDisplayPanel
              type={activeType}
              items={homeDraft}
              loading={overview.isLoading}
              dirty={homeDirty}
              saving={homeMutation.isPending}
              editable={canUpdate}
              onToggle={toggleHomeItem}
              onReorder={(ordered) => setHomeDraft(ordered)}
              onSave={() => {
                if (!homeDirty) return;
                homeMutation.mutate();
              }}
            />
          ) : null}

          {!isCategory ? (
            <section className="ui-card p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-primary" />
                <h2 className="text-sm font-semibold">最大可选数量</h2>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                商品编辑时，{meta.label}最多可以选择多少个。设置后前端选择器会阻止继续添加，后端保存时也会再次校验。
              </p>
              <div className="mt-4 flex items-end gap-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="tag-max-count"
                    className="text-[11px] font-medium text-muted-foreground"
                  >
                    最多可选
                  </label>
                  <Input
                    id="tag-max-count"
                    type="number"
                    min={1}
                    max={30}
                    value={maxCount}
                    disabled={!canUpdate}
                    onChange={(event) => setMaxCount(event.target.value)}
                    className="w-24"
                  />
                </div>
                {canUpdate ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="mb-0"
                    disabled={maxInvalid}
                    loading={maxMutation.isPending}
                    onClick={() => maxMutation.mutate()}
                  >
                    保存
                  </Button>
                ) : null}
              </div>
              <div className="mt-4 rounded-lg border border-border/70 bg-muted/30 px-3 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
                当前上限：<span className="font-semibold text-foreground">{currentMax}</span> 个。
                已选超过上限的旧商品不会被自动修改，再次编辑保存时需要先删到上限以内。
              </div>
            </section>
          ) : null}

          <section className="ui-card p-4 text-[11px] leading-relaxed text-muted-foreground">
            <div className="flex items-center gap-2 text-foreground">
              <Tag className="h-3.5 w-3.5 text-primary" />
              <span className="text-xs font-semibold">使用说明</span>
            </div>
            <ul className="mt-2 space-y-1.5">
              <li>· 新增、重命名、删除会立即同步到商品编辑与搜索下拉。</li>
              <li>· 品类标签是商品分类的唯一来源，并控制首页「按品类挑花」的展示。</li>
              <li>· 场景标签可控制首页「把今天的花，送给在意的人」下方的场景展示。</li>
              <li>· 关闭首页展示不会影响商品筛选、编辑与已有商品数据。</li>
              <li>· 删除标签不会清空商品里已经保存的旧值。</li>
              <li>· 花语标签会以「，」拼接保存，并参与推荐内容相似度计算。</li>
            </ul>
          </section>
        </aside>
      </div>

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="删除标签"
        description="删除后，已经使用该标签的商品仍会保留原值。"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              取消
            </Button>
            <Button
              variant="destructive"
              loading={deleteMutation.isPending}
              onClick={() => {
                if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
              }}
            >
              删除
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted-foreground">
          确定删除「<span className="font-medium text-foreground">{deleteTarget?.name}</span>」吗？
        </p>
      </Dialog>
    </div>
  );
}

function HomeDisplayPanel({
  type,
  items,
  loading,
  dirty,
  saving,
  editable,
  onToggle,
  onReorder,
  onSave,
}: {
  type: "CATEGORY" | "OCCASION";
  items: HomeDraftItem[];
  loading: boolean;
  dirty: boolean;
  saving: boolean;
  editable: boolean;
  onToggle: (id: number, visible: boolean) => void;
  onReorder: (items: HomeDraftItem[]) => void;
  onSave: () => void;
}) {
  const isCategory = type === "CATEGORY";
  const reduceMotion = useReducedMotion();
  const visibleCount = items.filter((item) => item.visible).length;
  const [keyword, setKeyword] = useState("");
  const search = keyword.trim().toLowerCase();
  const indexedItems = useMemo(
    () =>
      items
        .map((item, index) => ({ item, index }))
        .filter(({ item }) => !search || item.name.toLowerCase().includes(search)),
    [items, search],
  );
  const homeSort = useLongPressSort({
    items,
    group: `tag-home-${type}`,
    disabled: loading || Boolean(search) || !editable,
    animation: reduceMotion ? 0 : 320,
    onCommit: onReorder,
  });

  useEffect(() => {
    setKeyword("");
  }, [type]);

  return (
    <section className="ui-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <Home className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold">首页展示</h2>
        </div>
        <span className="rounded-full border border-border bg-muted/40 px-2 py-1 text-[10px] tabular-nums text-muted-foreground">
          展示 {visibleCount}/{items.length}
        </span>
      </div>
      <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
        {isCategory
          ? "控制首页「按品类挑花」栏目展示哪些品类与先后顺序；关闭后仍可用于商品筛选与编辑。"
          : "控制首页「把今天的花，送给在意的人」下方的场景标签与先后顺序；关闭后仍可用于商品筛选与编辑。"}
      </p>

      {loading ? (
        <div className="mt-3 space-y-1.5">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-8 w-full rounded-lg" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-border py-6 text-center text-[11px] text-muted-foreground">
          先添加标签，再配置首页展示。
        </p>
      ) : (
        <>
          <ListSearch
            value={keyword}
            onChange={setKeyword}
            placeholder="搜索标签"
            aria-label="搜索首页展示标签"
            containerClassName="mt-3"
          />
          <p className="mt-1.5 text-[10px] text-muted-foreground">
            {!editable
              ? "当前账号只有查看权限，无法调整展示顺序。"
              : search
                ? "清空搜索后可拖动排序。"
                : "长按列表项拖动排序；聚焦后可用方向键调整。"}
          </p>
          {indexedItems.length === 0 ? (
            <p className="mt-3 rounded-lg border border-dashed border-border py-6 text-center text-[11px] text-muted-foreground">
              没有匹配“{keyword.trim()}”的标签。
            </p>
          ) : (
            <ul
              {...homeSort.getGroupProps()}
              className="mt-2 max-h-72 space-y-1.5 overflow-y-auto overscroll-contain pr-0.5"
            >
              {indexedItems.map(({ item, index }) => (
                <li
                  key={item.id}
                  data-sortable-id={item.id}
                  {...homeSort.getItemProps(item.id)}
                  title={
                    !editable
                      ? "当前账号只有查看权限"
                      : search
                        ? "清空搜索后可拖动排序"
                        : "长按拖动排序；聚焦后可用方向键调整"
                  }
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg border px-2 py-1.5 outline-none transition-[background-color,border-color,box-shadow] select-none focus-visible:ring-2 focus-visible:ring-primary/30",
                    item.visible
                      ? "border-border/70 bg-muted/20"
                      : "border-dashed border-border/70 bg-transparent",
                    !search && editable && "cursor-grab touch-none",
                  )}
                >
                  <span className="w-4 shrink-0 text-center text-[10px] tabular-nums text-muted-foreground">
                    {index + 1}
                  </span>
                  <span
                    className={cn(
                      "min-w-0 flex-1 truncate text-xs",
                      item.visible ? "font-medium" : "text-muted-foreground",
                    )}
                  >
                    {item.name}
                  </span>
                  <GripVertical
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60"
                  />
                  <Switch
                    checked={item.visible}
                    disabled={!editable}
                    onCheckedChange={(checked) => onToggle(item.id, checked)}
                    label={`首页展示 ${item.name}`}
                  />
                </li>
              ))}
            </ul>
          )}
          {editable ? (
            <Button
              type="button"
              variant="outline"
              className="mt-3 w-full"
              disabled={!dirty}
              loading={saving}
              onClick={onSave}
            >
              保存展示配置
            </Button>
          ) : null}
          <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
            {!editable
              ? "当前账号只有查看权限，无法保存展示配置。"
              : dirty
                ? "有未保存的修改，保存后商城首页立即生效。"
                : "当前配置已保存。"}
          </p>
        </>
      )}
    </section>
  );
}

function TagChip({
  tag,
  editing,
  onStartEdit,
  onEditName,
  onCancelEdit,
  onSaveEdit,
  saving,
  canEdit,
  canDelete,
  onDelete,
}: {
  tag: TagOptionVO;
  editing: { id: number; name: string } | null;
  onStartEdit: (tag: TagOptionVO) => void;
  onEditName: (name: string) => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  saving: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onDelete: () => void;
}) {
  const isEditing = editing?.id === tag.id;
  return (
    <div className="inline-flex max-w-full items-center gap-1 rounded-lg border border-border bg-muted/30 py-1 pr-1 pl-2.5">
      {isEditing ? (
        <>
          <Input
            autoFocus
            value={editing?.name ?? ""}
            maxLength={30}
            className="h-7 w-36 border-border bg-background px-2 text-xs"
            onChange={(event) => onEditName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                onSaveEdit();
              }
              if (event.key === "Escape") {
                event.preventDefault();
                onCancelEdit();
              }
            }}
          />
          <button
            type="button"
            aria-label="保存重命名"
            disabled={saving}
            onClick={onSaveEdit}
            className="rounded-md p-1 text-primary transition-colors hover:bg-primary/10 disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="取消重命名"
            onClick={onCancelEdit}
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </>
      ) : (
        <>
          <span className="max-w-44 truncate text-xs font-medium">{tag.name}</span>
          {canEdit ? (
            <button
              type="button"
              aria-label={`编辑 ${tag.name}`}
              onClick={() => onStartEdit(tag)}
              className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <Pencil className="h-3 w-3" />
            </button>
          ) : null}
          {canDelete ? (
            <button
              type="button"
              aria-label={`删除 ${tag.name}`}
              onClick={onDelete}
              className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          ) : null}
        </>
      )}
    </div>
  );
}

function TagTypeSwitch({
  value,
  counts,
  onChange,
}: {
  value: TagType;
  counts: Record<TagType, number>;
  onChange: (type: TagType) => void;
}) {
  const options: Array<{ value: TagType; label: string; icon: LucideIcon }> = [
    { value: "CATEGORY", label: "品类标签", icon: LayoutGrid },
    { value: "OCCASION", label: "场景标签", icon: Heart },
    { value: "FESTIVAL", label: "节日标签", icon: CalendarDays },
    { value: "MEANING", label: "花语标签", icon: Flower2 },
  ];

  return (
    <LayoutGroup id="admin-tag-type">
      <div
        className="flex flex-wrap rounded-lg border border-border bg-muted/40 p-0.5"
        role="group"
        aria-label="标签类型"
      >
        {options.map((option) => {
          const active = value === option.value;
          const Icon = option.icon;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.value)}
              className={cn(
                "relative flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium transition-colors",
                active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {active ? (
                <motion.span
                  layoutId="admin-tag-type-pill"
                  className="absolute inset-0 rounded-md bg-card shadow-sm"
                  transition={SPRING_LAYOUT}
                />
              ) : null}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                <Icon className="h-3.5 w-3.5" />
                {option.label}
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums",
                    active ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
                  )}
                >
                  {counts[option.value]}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}
