import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarClock,
  CheckCircle2,
  Clock3,
  Pencil,
  Percent,
  Plus,
  Power,
  Search,
  Send,
  TicketPercent,
} from "lucide-react";
import { adminService } from "@/lib/services";
import { getErrorMessage } from "@/lib/api-client";
import { formatCurrency, formatDateTime, splitTags } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { useDict } from "@/hooks/queries";
import { toast } from "@/stores/toast";
import type {
  CouponSaveRequest,
  CouponScopeType,
  CouponStatus,
  CouponVO,
} from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CustomSelect } from "@/components/ui/custom-select";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

interface CouponFormState {
  name: string;
  thresholdAmount: string;
  discountAmount: string;
  scopeType: CouponScopeType;
  status: CouponStatus;
  validFrom: string;
  validTo: string;
  productIds: number[];
}

const EMPTY_FORM: CouponFormState = {
  name: "",
  thresholdAmount: "0",
  discountAmount: "",
  scopeType: "ALL",
  status: "ENABLED",
  validFrom: "",
  validTo: "",
  productIds: [],
};

const scopeOptions = [
  { value: "ALL", label: "全场通用" },
  { value: "PRODUCT", label: "指定商品" },
];

const statusOptions = [
  { value: "ENABLED", label: "启用" },
  { value: "DISABLED", label: "停用" },
];

interface ProductFilterState {
  category: string;
  flowerMeaning: string;
  occasion: string;
  festival: string;
  season: string;
}

const EMPTY_PRODUCT_FILTER: ProductFilterState = {
  category: "",
  flowerMeaning: "",
  occasion: "",
  festival: "",
  season: "",
};

function rateLabel(value?: number | null) {
  return `${(value ?? 0).toFixed(1)}%`;
}

function toForm(coupon: CouponVO): CouponFormState {
  return {
    name: coupon.name,
    thresholdAmount: String(coupon.thresholdAmount),
    discountAmount: String(coupon.discountAmount),
    scopeType: coupon.scopeType,
    status: coupon.status,
    validFrom: coupon.validFrom ? coupon.validFrom.slice(0, 16) : "",
    validTo: coupon.validTo ? coupon.validTo.slice(0, 16) : "",
    productIds: coupon.productIds,
  };
}

export function AdminCouponsPage() {
  const queryClient = useQueryClient();
  const [keyword, setKeyword] = useState("");
  const [editing, setEditing] = useState<CouponVO | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<CouponFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [productFilter, setProductFilter] =
    useState<ProductFilterState>(EMPTY_PRODUCT_FILTER);
  const dict = useDict().data;

  const couponsQuery = useQuery({
    queryKey: queryKeys.adminCoupons,
    queryFn: adminService.coupons,
  });
  const statsQuery = useQuery({
    queryKey: queryKeys.adminCouponStats,
    queryFn: adminService.couponStats,
  });
  const productsQuery = useQuery({
    queryKey: queryKeys.adminProducts({ page: 1, size: 200 }),
    queryFn: () => adminService.products({ page: 1, size: 200 }),
    enabled: dialogOpen && form.scopeType === "PRODUCT",
    staleTime: 5 * 60 * 1000,
  });

  const coupons = useMemo(() => couponsQuery.data ?? [], [couponsQuery.data]);
  const products = useMemo(
    () => [...(productsQuery.data?.records ?? [])].sort((a, b) => a.id - b.id),
    [productsQuery.data?.records],
  );
  const stats = statsQuery.data;
  const statsByCoupon = useMemo(() => {
    const map = new Map<number, NonNullable<typeof stats>["items"][number]>();
    stats?.items.forEach((item) => map.set(item.couponId, item));
    return map;
  }, [stats]);
  const categoryOptions = useMemo(
    () => (dict?.categories ?? []).map((value) => ({ value, label: value })),
    [dict?.categories],
  );
  const meaningOptions = useMemo(
    () => (dict?.flowerMeanings ?? []).map((value) => ({ value, label: value })),
    [dict?.flowerMeanings],
  );
  const occasionOptions = useMemo(
    () => (dict?.occasions ?? []).map((value) => ({ value, label: value })),
    [dict?.occasions],
  );
  const festivalOptions = useMemo(
    () => (dict?.festivals ?? []).map((value) => ({ value, label: value })),
    [dict?.festivals],
  );
  const seasonOptions = useMemo(
    () =>
      (dict?.seasons ?? []).map((season) => ({ value: season.value, label: season.label })),
    [dict?.seasons],
  );
  const filteredProducts = useMemo(
    () =>
      products.filter((product) => {
        if (productFilter.category && product.category !== productFilter.category) {
          return false;
        }
        if (
          productFilter.flowerMeaning &&
          product.flowerMeaning !== productFilter.flowerMeaning
        ) {
          return false;
        }
        if (
          productFilter.occasion &&
          !splitTags(product.occasionTags).includes(productFilter.occasion)
        ) {
          return false;
        }
        if (
          productFilter.festival &&
          !splitTags(product.festivalTags).includes(productFilter.festival)
        ) {
          return false;
        }
        if (productFilter.season && product.seasonSuitability !== productFilter.season) {
          return false;
        }
        return true;
      }),
    [products, productFilter],
  );
  const search = keyword.trim().toLowerCase();
  const filteredCoupons = useMemo(() => {
    if (!search) return coupons;
    return coupons.filter((coupon) =>
      [
        coupon.name,
        coupon.scopeTypeLabel,
        coupon.statusLabel,
        ...coupon.productNames,
      ].some((value) => value?.toLowerCase().includes(search)),
    );
  }, [coupons, search]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.adminCoupons });
    void queryClient.invalidateQueries({ queryKey: queryKeys.staffCouponOptions });
  };

  const saveMutation = useMutation({
    mutationFn: (body: CouponSaveRequest) =>
      editing
        ? adminService.updateCoupon(editing.id, body)
        : adminService.createCoupon(body),
    onSuccess: () => {
      toast.success(editing ? "优惠券已更新" : "优惠券已创建");
      setDialogOpen(false);
      setEditing(null);
      setForm(EMPTY_FORM);
      invalidate();
    },
    onError: (error) => setFormError(getErrorMessage(error)),
  });

  const statusMutation = useMutation({
    mutationFn: (coupon: CouponVO) =>
      adminService.setCouponStatus(
        coupon.id,
        coupon.status === "ENABLED" ? "DISABLED" : "ENABLED",
      ),
    onSuccess: (coupon) => {
      toast.success(coupon.status === "ENABLED" ? "优惠券已启用" : "优惠券已停用");
      invalidate();
    },
    onError: (error) => toast.error("调整优惠券状态失败", getErrorMessage(error)),
  });

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setProductFilter(EMPTY_PRODUCT_FILTER);
    setFormError("");
    setDialogOpen(true);
  };

  const openEdit = (coupon: CouponVO) => {
    setEditing(coupon);
    setForm(toForm(coupon));
    setProductFilter(EMPTY_PRODUCT_FILTER);
    setFormError("");
    setDialogOpen(true);
  };

  const toggleProduct = (productId: number) => {
    setForm((current) => ({
      ...current,
      productIds: current.productIds.includes(productId)
        ? current.productIds.filter((id) => id !== productId)
        : [...current.productIds, productId],
    }));
  };

  const submit = () => {
    const name = form.name.trim();
    const threshold = Number(form.thresholdAmount);
    const discount = Number(form.discountAmount);
    if (!name) {
      setFormError("请输入优惠券名称");
      return;
    }
    if (!Number.isFinite(threshold) || threshold < 0) {
      setFormError("使用门槛不能小于 0");
      return;
    }
    if (!Number.isFinite(discount) || discount <= 0) {
      setFormError("优惠金额必须大于 0");
      return;
    }
    if (threshold > 0 && discount > threshold) {
      setFormError("优惠金额不能高于使用门槛");
      return;
    }
    if (form.validFrom && form.validTo && form.validTo <= form.validFrom) {
      setFormError("结束时间必须晚于开始时间");
      return;
    }
    if (form.scopeType === "PRODUCT" && form.productIds.length === 0) {
      setFormError("请至少选择一个适用商品");
      return;
    }
    setFormError("");
    saveMutation.mutate({
      name,
      thresholdAmount: threshold,
      discountAmount: discount,
      scopeType: form.scopeType,
      status: form.status,
      validFrom: form.validFrom || undefined,
      validTo: form.validTo || undefined,
      productIds: form.scopeType === "PRODUCT" ? form.productIds : undefined,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">优惠券管理</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            维护全场或指定商品优惠券，店员可在已完成订单中向买家发放。
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          新建优惠券
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {[
          { label: "发放数量", value: stats?.issuedCount ?? 0, icon: Send },
          { label: "领取数量", value: stats?.claimedCount ?? 0, icon: TicketPercent },
          { label: "使用数量", value: stats?.usedCount ?? 0, icon: CheckCircle2 },
          { label: "过期数量", value: stats?.expiredCount ?? 0, icon: Clock3 },
          { label: "领取率", value: rateLabel(stats?.claimRate), icon: Percent },
          { label: "使用率", value: rateLabel(stats?.useRate), icon: Percent },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="ui-card flex items-center gap-3 p-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground">{item.label}</p>
                <p className="truncate text-lg font-semibold tabular">{item.value}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="ui-card flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="搜索名称、范围、状态或商品"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
          />
        </div>
        <span className="text-xs text-muted-foreground">
          共 {filteredCoupons.length} 张
        </span>
      </div>

      {couponsQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-48 w-full rounded-xl" />
          ))}
        </div>
      ) : couponsQuery.isError ? (
        <ErrorState
          title="优惠券加载失败"
          description={getErrorMessage(couponsQuery.error)}
          onRetry={() => void couponsQuery.refetch()}
        />
      ) : filteredCoupons.length === 0 ? (
        <EmptyState
          icon={TicketPercent}
          title={search ? "没有匹配的优惠券" : "还没有优惠券"}
          description={
            search ? "换个关键词再试试。" : "创建第一张优惠券，配置门槛与适用范围。"
          }
          action={
            search ? undefined : (
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                新建优惠券
              </Button>
            )
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredCoupons.map((coupon) => (
            <article key={coupon.id} className="ui-card overflow-hidden">
              <div className="flex items-start justify-between gap-3 border-b border-border/60 bg-muted/20 px-4 py-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <TicketPercent className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{coupon.name}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {coupon.scopeTypeLabel}
                    </p>
                  </div>
                </div>
                <Badge variant={coupon.status === "ENABLED" ? "success" : "secondary"}>
                  {coupon.statusLabel}
                </Badge>
              </div>
              <div className="space-y-3 px-4 py-4">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-2xl font-semibold tabular text-flower-rose">
                      {formatCurrency(coupon.discountAmount)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {coupon.thresholdAmount > 0
                        ? `满 ${formatCurrency(coupon.thresholdAmount)} 可用`
                        : "无门槛"}
                    </p>
                  </div>
                  <p className="max-w-[55%] text-right text-[11px] leading-relaxed text-muted-foreground">
                    {coupon.scopeType === "PRODUCT"
                      ? coupon.productNames.join("、") || "未配置商品"
                      : "全场商品可用"}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <CalendarClock className="h-3.5 w-3.5" />
                  {coupon.validFrom || coupon.validTo
                    ? `${coupon.validFrom ? formatDateTime(coupon.validFrom) : "不限"} 至 ${
                        coupon.validTo ? formatDateTime(coupon.validTo) : "不限"
                      }`
                    : "长期有效"}
                </div>
                {statsByCoupon.has(coupon.id) ? (
                  <div className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2">
                    <p className="text-[11px] text-muted-foreground">
                      发放 {statsByCoupon.get(coupon.id)?.issuedCount ?? 0} · 领取{" "}
                      {statsByCoupon.get(coupon.id)?.claimedCount ?? 0} · 使用{" "}
                      {statsByCoupon.get(coupon.id)?.usedCount ?? 0} · 过期{" "}
                      {statsByCoupon.get(coupon.id)?.expiredCount ?? 0}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      领取率 {rateLabel(statsByCoupon.get(coupon.id)?.claimRate)} · 使用率{" "}
                      {rateLabel(statsByCoupon.get(coupon.id)?.useRate)}
                    </p>
                  </div>
                ) : (
                  <p className="text-[11px] text-muted-foreground">暂无发放记录</p>
                )}
              </div>
              <div className="flex items-center justify-end gap-2 border-t border-border/60 px-4 py-3">
                <Button size="sm" variant="outline" onClick={() => openEdit(coupon)}>
                  <Pencil className="h-3.5 w-3.5" />
                  编辑
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  loading={
                    statusMutation.isPending && statusMutation.variables?.id === coupon.id
                  }
                  onClick={() => statusMutation.mutate(coupon)}
                >
                  <Power className="h-3.5 w-3.5" />
                  {coupon.status === "ENABLED" ? "停用" : "启用"}
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (saveMutation.isPending) return;
          setDialogOpen(open);
          if (!open) setFormError("");
        }}
        title={editing ? "编辑优惠券" : "新建优惠券"}
        description="优惠金额会从订单商品金额中抵扣，指定商品券仅统计适用商品小计。"
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setDialogOpen(false)}
              disabled={saveMutation.isPending}
            >
              取消
            </Button>
            <Button onClick={submit} loading={saveMutation.isPending}>
              {editing ? "保存修改" : "创建优惠券"}
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="coupon-name">优惠券名称</Label>
              <Input
                id="coupon-name"
                data-autofocus
                value={form.name}
                maxLength={100}
                placeholder="例如：新客立减 20 元券"
                onChange={(event) =>
                  setForm((current) => ({ ...current, name: event.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="coupon-threshold">使用门槛（元）</Label>
              <Input
                id="coupon-threshold"
                type="number"
                min={0}
                step="0.01"
                value={form.thresholdAmount}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    thresholdAmount: event.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="coupon-discount">优惠金额（元）</Label>
              <Input
                id="coupon-discount"
                type="number"
                min={0.01}
                step="0.01"
                value={form.discountAmount}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    discountAmount: event.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>适用范围</Label>
              <CustomSelect
                className="w-full justify-between"
                options={scopeOptions}
                value={form.scopeType}
                placeholderSelectable={false}
                onChange={(value) =>
                  setForm((current) => ({
                    ...current,
                    scopeType: value as CouponScopeType,
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>状态</Label>
              <CustomSelect
                className="w-full justify-between"
                options={statusOptions}
                value={form.status}
                placeholderSelectable={false}
                onChange={(value) =>
                  setForm((current) => ({
                    ...current,
                    status: value as CouponStatus,
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="coupon-valid-from">开始时间</Label>
              <Input
                id="coupon-valid-from"
                type="datetime-local"
                value={form.validFrom}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    validFrom: event.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="coupon-valid-to">结束时间</Label>
              <Input
                id="coupon-valid-to"
                type="datetime-local"
                value={form.validTo}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    validTo: event.target.value,
                  }))
                }
              />
            </div>
          </div>

          {form.scopeType === "PRODUCT" ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>适用商品</Label>
                <span className="text-[11px] text-muted-foreground">
                  共 {filteredProducts.length} 个，已选 {form.productIds.length} 个
                </span>
              </div>
              <div className="grid gap-2 rounded-lg border border-border/60 bg-muted/15 p-2.5 sm:grid-cols-2 lg:grid-cols-3">
                <CustomSelect
                  className="w-full justify-between"
                  options={categoryOptions}
                  value={productFilter.category}
                  placeholder="全部分类"
                  onChange={(value) =>
                    setProductFilter((current) => ({ ...current, category: value }))
                  }
                />
                <CustomSelect
                  className="w-full justify-between"
                  options={meaningOptions}
                  value={productFilter.flowerMeaning}
                  placeholder="全部花语"
                  onChange={(value) =>
                    setProductFilter((current) => ({ ...current, flowerMeaning: value }))
                  }
                />
                <CustomSelect
                  className="w-full justify-between"
                  options={occasionOptions}
                  value={productFilter.occasion}
                  placeholder="全部场合"
                  onChange={(value) =>
                    setProductFilter((current) => ({ ...current, occasion: value }))
                  }
                />
                <CustomSelect
                  className="w-full justify-between"
                  options={festivalOptions}
                  value={productFilter.festival}
                  placeholder="全部节日"
                  onChange={(value) =>
                    setProductFilter((current) => ({ ...current, festival: value }))
                  }
                />
                <CustomSelect
                  className="w-full justify-between"
                  options={seasonOptions}
                  value={productFilter.season}
                  placeholder="全部季节"
                  onChange={(value) =>
                    setProductFilter((current) => ({ ...current, season: value }))
                  }
                />
                <Button
                  variant="ghost"
                  size="sm"
                  className="justify-center text-muted-foreground"
                  onClick={() => setProductFilter(EMPTY_PRODUCT_FILTER)}
                >
                  重置筛选
                </Button>
              </div>
              <div className="max-h-56 overflow-y-auto rounded-lg border border-border/60 p-2">
                {productsQuery.isLoading ? (
                  <div className="space-y-2 p-1">
                    <Skeleton className="h-8 w-full" />
                    <Skeleton className="h-8 w-full" />
                  </div>
                ) : productsQuery.isError ? (
                  <ErrorState
                    compact
                    title="商品加载失败"
                    description={getErrorMessage(productsQuery.error)}
                    onRetry={() => void productsQuery.refetch()}
                  />
                ) : filteredProducts.length === 0 ? (
                  <p className="px-2 py-4 text-center text-[11px] text-muted-foreground">
                    没有符合筛选条件的商品，试试重置筛选。
                  </p>
                ) : (
                  <div className="grid gap-1 sm:grid-cols-2">
                    {filteredProducts.map((product) => (
                      <label
                        key={product.id}
                        className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-muted/50"
                      >
                        <input
                          type="checkbox"
                          className="h-3.5 w-3.5 accent-primary"
                          checked={form.productIds.includes(product.id)}
                          onChange={() => toggleProduct(product.id)}
                        />
                        <span className="min-w-0 truncate">
                          #{product.id} {product.name}
                        </span>
                        <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                          {product.status === "OFF_SHELF" ? "已下架" : formatCurrency(product.price)}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : null}

          {formError ? (
            <p className="rounded-lg border border-destructive/30 bg-destructive/[0.06] px-3 py-2 text-xs text-destructive">
              {formError}
            </p>
          ) : null}
        </div>
      </Dialog>
    </div>
  );
}
