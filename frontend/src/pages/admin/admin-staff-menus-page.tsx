import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RotateCcw, Save, ShieldCheck, Store, UserRound } from "lucide-react";
import { adminService } from "@/lib/services";
import { queryKeys } from "@/lib/query-keys";
import { getErrorMessage } from "@/lib/api-client";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { toast } from "@/stores/toast";
import type {
  StaffMenuAction,
  StaffMenuConfigItem,
  StaffMenuScope,
  StaffMenuUserVO,
  StaffMenuVO,
} from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CustomSelect } from "@/components/ui/custom-select";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { ListSearch } from "@/components/ui/list-search";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";

const scopeOptions: Array<{ value: StaffMenuScope; label: string }> = [
  { value: "READ_ONLY", label: "只读" },
  { value: "MAINTAIN", label: "可维护" },
  { value: "FULL", label: "全部" },
];

const scopeRank: Record<StaffMenuScope, number> = {
  READ_ONLY: 0,
  MAINTAIN: 1,
  FULL: 2,
};

const scopeActions: Record<StaffMenuScope, StaffMenuAction[]> = {
  READ_ONLY: ["VIEW"],
  MAINTAIN: ["VIEW", "CREATE", "UPDATE", "EXECUTE"],
  FULL: ["VIEW", "CREATE", "UPDATE", "DELETE", "EXECUTE"],
};

const actionLabels: Record<StaffMenuAction, string> = {
  VIEW: "查看",
  CREATE: "新增",
  UPDATE: "编辑",
  DELETE: "删除",
  EXECUTE: "操作",
};

const menuActionLabels: Partial<
  Record<StaffMenuConfigItem["key"], Partial<Record<StaffMenuAction, string>>>
> = {
  "staff.orders": { CREATE: "操作" },
  "staff.inventory": { CREATE: "调整" },
  "staff.service": { CREATE: "回复", EXECUTE: "解锁" },
  "staff.coupons": { CREATE: "发放" },
};

function actionLabelsFor(menu: StaffMenuVO, scope: StaffMenuScope): string[] {
  const available = new Set(menu.availableActions);
  const labels = scopeActions[scope]
    .filter((action) => available.has(action))
    .map((action) => menuActionLabels[menu.key]?.[action] ?? actionLabels[action]);
  return Array.from(new Set(labels));
}

function scopeOptionsFor(maxScope: StaffMenuScope) {
  return scopeOptions.filter(
    (option) => scopeRank[option.value] <= scopeRank[maxScope],
  );
}

function configOf(menus: StaffMenuVO[]): StaffMenuConfigItem[] {
  return menus.map((menu) => ({
    key: menu.key,
    enabled: menu.enabled,
    scope: menu.scope,
  }));
}

export function AdminStaffMenusPage() {
  const queryClient = useQueryClient();
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [draft, setDraft] = useState<StaffMenuConfigItem[]>([]);
  const [keyword, setKeyword] = useState("");

  const query = useQuery({
    queryKey: queryKeys.adminStaffMenus,
    queryFn: adminService.staffMenus,
  });

  const staff = useMemo(() => query.data ?? [], [query.data]);
  const filteredStaff = useMemo(() => {
    const search = keyword.trim().toLowerCase();
    if (!search) return staff;
    return staff.filter(
      (item) =>
        item.username.toLowerCase().includes(search) ||
        (item.nickname ?? "").toLowerCase().includes(search) ||
        (item.storeName ?? "").toLowerCase().includes(search),
    );
  }, [keyword, staff]);

  useEffect(() => {
    if (staff.length === 0) {
      setSelectedUserId(null);
      return;
    }
    setSelectedUserId((current) =>
      current && staff.some((item) => item.userId === current)
        ? current
        : staff[0].userId,
    );
  }, [staff]);

  const selectedUser = useMemo(
    () => staff.find((item) => item.userId === selectedUserId) ?? null,
    [selectedUserId, staff],
  );

  useEffect(() => {
    setDraft(selectedUser ? configOf(selectedUser.menus) : []);
  }, [selectedUser]);

  const dirty = useMemo(() => {
    if (!selectedUser) return false;
    const current = new Map(draft.map((item) => [item.key, item]));
    return selectedUser.menus.some((menu) => {
      const next = current.get(menu.key);
      return !next || next.enabled !== menu.enabled || next.scope !== menu.scope;
    });
  }, [draft, selectedUser]);

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!selectedUser) throw new Error("请选择店员");
      return adminService.saveStaffMenu(selectedUser.userId, { menus: draft });
    },
    onSuccess: (saved) => {
      toast.success("菜单权限已保存", saved.nickname || saved.username);
      setDraft(configOf(saved.menus));
      queryClient.setQueryData<StaffMenuUserVO[]>(
        queryKeys.adminStaffMenus,
        (current) =>
          current?.map((item) => (item.userId === saved.userId ? saved : item)) ??
          current,
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.staffMenus });
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminStaffMenus });
    },
    onError: (error) => toast.error("保存菜单权限失败", getErrorMessage(error)),
  });

  const updateDraft = (
    key: StaffMenuConfigItem["key"],
    patch: Partial<StaffMenuConfigItem>,
  ) => {
    setDraft((current) =>
      current.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  };

  const resetDraft = () => {
    if (!selectedUser) return;
    setDraft(configOf(selectedUser.menus));
  };

  const draftMap = useMemo(
    () => new Map(draft.map((item) => [item.key, item])),
    [draft],
  );
  const groups = useMemo(() => {
    const result: Array<{ label: string; menus: StaffMenuVO[] }> = [];
    selectedUser?.menus.forEach((menu) => {
      const group = result.find((item) => item.label === menu.group);
      if (group) group.menus.push(menu);
      else result.push({ label: menu.group, menus: [menu] });
    });
    return result;
  }, [selectedUser]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">店员菜单权限</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            为每位店员配置可见菜单与操作范围；门店与 AI 助手为必选菜单，由系统强制开启，操作标签按页面实际功能展示。
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!dirty || saveMutation.isPending}
            onClick={resetDraft}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            重置
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!selectedUser || !dirty}
            loading={saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
          >
            <Save className="h-3.5 w-3.5" />
            保存配置
          </Button>
        </div>
      </div>

      {query.isLoading ? (
        <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
          <Skeleton className="h-96 w-full rounded-xl" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      ) : query.isError ? (
        <div className="ui-card">
          <ErrorState
            title="店员列表没送到"
            description={getErrorMessage(query.error)}
            onRetry={() => void query.refetch()}
          />
        </div>
      ) : staff.length === 0 ? (
        <div className="ui-card">
          <EmptyState
            icon={ShieldCheck}
            title="还没有店员账号"
            description="先在用户管理中创建店员账号，再回到这里配置菜单权限。"
            bare
          />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
          <div className="relative min-h-0">
            <aside className="ui-card flex h-full min-h-0 max-h-[calc(100dvh-220px)] flex-col overflow-hidden p-3 lg:absolute lg:inset-0 lg:max-h-none">
              <ListSearch
                value={keyword}
                onChange={setKeyword}
                placeholder="搜索店员、昵称或门店"
                aria-label="搜索店员"
                containerClassName="mb-2"
              />
              <div className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain pr-1">
                {filteredStaff.length === 0 ? (
                  <p className="px-2 py-8 text-center text-xs text-muted-foreground">
                    没有匹配的店员。
                  </p>
                ) : (
                  filteredStaff.map((item) => {
                    const active = item.userId === selectedUserId;
                    const enabledCount = item.menus.filter((menu) => menu.enabled).length;
                    return (
                      <button
                        key={item.userId}
                        type="button"
                        onClick={() => setSelectedUserId(item.userId)}
                        className={cn(
                          "flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors",
                          active
                            ? "bg-accent text-accent-foreground"
                            : "hover:bg-accent/50",
                        )}
                      >
                        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                          <UserRound className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-semibold">
                              {item.nickname || item.username}
                            </span>
                            <span className="shrink-0 text-[10px] text-muted-foreground tabular">
                              {enabledCount}/{item.menus.length}
                            </span>
                          </span>
                          <span className="mt-0.5 flex items-center gap-1 truncate text-[10px] text-muted-foreground">
                            <Store className="h-3 w-3 shrink-0" />
                            {item.storeName || "未绑定门店"}
                          </span>
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </aside>
          </div>

          <section className="ui-card p-4 sm:p-5">
            {selectedUser ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 pb-4">
                  <div>
                    <h2 className="text-sm font-semibold">
                      {selectedUser.nickname || selectedUser.username}
                      <span className="ml-2 text-xs font-normal text-muted-foreground">
                        @{selectedUser.username}
                      </span>
                    </h2>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {selectedUser.storeName || "未绑定门店"}
                      {selectedUser.updatedAt
                        ? ` · 最近保存 ${formatDateTime(selectedUser.updatedAt)}`
                        : ""}
                    </p>
                  </div>
                  <Badge variant={dirty ? "warning" : "secondary"}>
                    {dirty ? "有未保存修改" : "配置已同步"}
                  </Badge>
                </div>

                {groups.map((group) => (
                  <div key={group.label} className="space-y-2">
                    <h3 className="text-[11px] font-medium tracking-[0.12em] text-muted-foreground uppercase">
                      {group.label}
                    </h3>
                    <div className="grid gap-2 xl:grid-cols-2">
                      {group.menus.map((menu) => {
                        const config = draftMap.get(menu.key);
                        const enabled = config?.enabled ?? menu.enabled;
                        const scope = config?.scope ?? menu.scope;
                        const allowedScopeOptions = scopeOptionsFor(menu.maxScope);
                        const scopeLocked =
                          menu.required || allowedScopeOptions.length <= 1;
                        return (
                          <div
                            key={menu.key}
                            className={cn(
                              "flex flex-col gap-3 rounded-xl border p-3 transition-colors sm:flex-row sm:items-center",
                              enabled
                                ? "border-border/70 bg-card"
                                : "border-dashed border-border/70 bg-muted/20",
                            )}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-xs font-semibold">{menu.label}</p>
                                {menu.required ? (
                                  <Badge variant="warning">必选</Badge>
                                ) : null}
                                <span className="truncate text-[10px] text-muted-foreground">
                                  {menu.path}
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                                {menu.description}
                              </p>
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {actionLabelsFor(menu, scope).map((label) => (
                                  <span
                                    key={label}
                                    className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
                                  >
                                    {label}
                                  </span>
                                ))}
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-3">
                              <div className="w-28">
                                <CustomSelect
                                  value={scope}
                                  onChange={(next) =>
                                    updateDraft(menu.key, {
                                      scope: next as StaffMenuScope,
                                    })
                                  }
                                  options={allowedScopeOptions}
                                  placeholderSelectable={false}
                                  disabled={scopeLocked || !enabled}
                                  aria-label={`${menu.label}操作范围`}
                                  className="h-8 text-xs"
                                />
                              </div>
                              <Switch
                                checked={enabled}
                                onCheckedChange={(checked) =>
                                  updateDraft(menu.key, { enabled: checked })
                                }
                                disabled={menu.required}
                                label={`${menu.label}菜单开关`}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={ShieldCheck}
                title="选择一位店员"
                description="从左侧选择店员后配置菜单与操作范围。"
                bare
              />
            )}
          </section>
        </div>
      )}
    </div>
  );
}
