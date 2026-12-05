import { useDeferredValue, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarClock,
  Gift,
  Plus,
  Search,
  TicketPercent,
  Trash2,
  UsersRound,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useStaffCouponCustomersQuery } from "@/hooks/queries";
import { getErrorMessage } from "@/lib/api-client";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { staffService } from "@/lib/services";
import { toast } from "@/stores/toast";
import type {
  CouponDistributionAudience,
  CouponDistributionSaveRequest,
  CouponDistributionVO,
} from "@/types/api";

const audienceOptions = [
  { value: "ALL", label: "全部用户" },
  { value: "NEW", label: "新注册用户" },
  { value: "SPECIFIED", label: "指定用户" },
];

const claimMinutesOptions = [
  { value: "30", label: "30 分钟内领取" },
  { value: "60", label: "1 小时内领取" },
  { value: "180", label: "3 小时内领取" },
  { value: "360", label: "6 小时内领取" },
  { value: "720", label: "12 小时内领取" },
  { value: "1440", label: "24 小时内领取" },
  { value: "4320", label: "3 天内领取" },
  { value: "10080", label: "7 天内领取" },
  { value: "43200", label: "30 天内领取" },
];

interface DistributionFormState {
  couponId: string;
  title: string;
  audienceType: CouponDistributionAudience;
  claimExpireMinutes: string;
  remark: string;
  userIds: number[];
}

const EMPTY_FORM: DistributionFormState = {
  couponId: "",
  title: "",
  audienceType: "ALL",
  claimExpireMinutes: "1440",
  remark: "",
  userIds: [],
};

export function StaffCouponsPage() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<DistributionFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [customerKeyword, setCustomerKeyword] = useState("");
  const [deleting, setDeleting] = useState<CouponDistributionVO | null>(null);
  const deferredKeyword = useDeferredValue(customerKeyword.trim());

  const distributionsQuery = useQuery({
    queryKey: queryKeys.staffCouponDistributions,
    queryFn: staffService.couponDistributions,
  });
  const couponsQuery = useQuery({
    queryKey: queryKeys.staffCouponOptions,
    queryFn: staffService.couponOptions,
    enabled: dialogOpen,
    staleTime: 5 * 60 * 1000,
  });
  const customersQuery = useStaffCouponCustomersQuery(
    deferredKeyword || undefined,
    dialogOpen && form.audienceType === "SPECIFIED",
  );

  const distributions = useMemo(
    () => distributionsQuery.data ?? [],
    [distributionsQuery.data],
  );
  const coupons = useMemo(() => couponsQuery.data ?? [], [couponsQuery.data]);
  const couponOptions = useMemo(
    () =>
      coupons.map((coupon) => ({
        value: String(coupon.id),
        label: `${coupon.name} · ${
          coupon.thresholdAmount > 0
            ? `满${formatCurrency(coupon.thresholdAmount)}减${formatCurrency(coupon.discountAmount)}`
            : `立减${formatCurrency(coupon.discountAmount)}`
        }`,
      })),
    [coupons],
  );
  const totals = useMemo(
    () =>
      distributions.reduce(
        (result, item) => ({
          recipients: result.recipients + item.recipientCount,
          claimed: result.claimed + item.claimedCount,
          used: result.used + item.usedCount,
        }),
        { recipients: 0, claimed: 0, used: 0 },
      ),
    [distributions],
  );
  const selectedCoupon = coupons.find((coupon) => String(coupon.id) === form.couponId);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.staffCouponDistributions });
  };

  const createMutation = useMutation({
    mutationFn: (body: CouponDistributionSaveRequest) =>
      staffService.createCouponDistribution(body),
    onSuccess: (distribution) => {
      toast.success(
        "优惠券已发放",
        `${distribution.title ?? distribution.couponName} 已进入待领取列表。`,
      );
      setDialogOpen(false);
      setForm(EMPTY_FORM);
      setCustomerKeyword("");
      invalidate();
    },
    onError: (error) => setFormError(getErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => staffService.deleteCouponDistribution(id),
    onSuccess: () => {
      toast.success("发放记录已删除", "未领取的优惠券已同步移除。");
      setDeleting(null);
      invalidate();
    },
    onError: (error) => toast.error("删除失败", getErrorMessage(error)),
  });

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setFormError("");
    setCustomerKeyword("");
    setDialogOpen(true);
  };

  const toggleCustomer = (userId: number) => {
    setForm((current) => ({
      ...current,
      userIds: current.userIds.includes(userId)
        ? current.userIds.filter((id) => id !== userId)
        : [...current.userIds, userId],
    }));
  };

  const submit = () => {
    const couponId = Number(form.couponId);
    const claimExpireMinutes = Number(form.claimExpireMinutes);
    if (!Number.isFinite(couponId) || couponId <= 0) {
      setFormError("请选择要发放的优惠券");
      return;
    }
    if (!Number.isFinite(claimExpireMinutes) || claimExpireMinutes < 1) {
      setFormError("请选择领取截止时间");
      return;
    }
    if (form.audienceType === "SPECIFIED" && form.userIds.length === 0) {
      setFormError("请至少选择一位用户");
      return;
    }
    setFormError("");
    createMutation.mutate({
      couponId,
      title: form.title.trim() || undefined,
      audienceType: form.audienceType,
      claimExpireMinutes,
      userIds: form.audienceType === "SPECIFIED" ? form.userIds : undefined,
      remark: form.remark.trim() || undefined,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">优惠券发放</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            发放每日、节日或周年庆优惠券，也可以定向发给新注册用户和指定用户。
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          新建发放
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: "发放批次", value: distributions.length, icon: Gift },
          { label: "覆盖用户", value: totals.recipients, icon: UsersRound },
          { label: "已领取", value: totals.claimed, icon: TicketPercent },
          { label: "已使用", value: totals.used, icon: TicketPercent },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="ui-card flex items-center gap-3 p-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[11px] text-muted-foreground">{item.label}</p>
                <p className="text-lg font-semibold tabular">{item.value}</p>
              </div>
            </div>
          );
        })}
      </div>

      {distributionsQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-52 w-full rounded-xl" />
          ))}
        </div>
      ) : distributionsQuery.isError ? (
        <ErrorState
          title="发放记录加载失败"
          description={getErrorMessage(distributionsQuery.error)}
          onRetry={() => void distributionsQuery.refetch()}
        />
      ) : distributions.length === 0 ? (
        <EmptyState
          icon={TicketPercent}
          title="还没有发放记录"
          description="选择一张优惠券并设置领取人群，用户即可在首页领取。"
          action={
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              新建发放
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {distributions.map((distribution) => (
            <article key={distribution.id} className="ui-card overflow-hidden">
              <div className="flex items-start justify-between gap-3 border-b border-border/60 bg-muted/20 px-4 py-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <TicketPercent className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">
                      {distribution.title ?? distribution.couponName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {distribution.couponName} · {distribution.couponScopeTypeLabel}
                    </p>
                  </div>
                </div>
                <Badge
                  variant={distribution.audienceType === "NEW" ? "success" : "outline"}
                  className="shrink-0"
                >
                  {distribution.audienceTypeLabel}
                </Badge>
              </div>
              <div className="space-y-3 px-4 py-4">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-2xl font-semibold tabular text-flower-rose">
                      {formatCurrency(distribution.discountAmount)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {distribution.thresholdAmount && distribution.thresholdAmount > 0
                        ? `满 ${formatCurrency(distribution.thresholdAmount)} 可用`
                        : "无门槛"}
                    </p>
                  </div>
                  <div className="text-right text-[11px] text-muted-foreground">
                    <p>领取窗口 {distribution.claimExpireMinutes} 分钟</p>
                    <p className="mt-0.5">创建人 {distribution.createdByName ?? "店员"}</p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-center">
                  <div>
                    <p className="text-sm font-semibold tabular">{distribution.recipientCount}</p>
                    <p className="text-[10px] text-muted-foreground">覆盖</p>
                  </div>
                  <div>
                    <p className="text-sm font-semibold tabular">{distribution.claimedCount}</p>
                    <p className="text-[10px] text-muted-foreground">已领</p>
                  </div>
                  <div>
                    <p className="text-sm font-semibold tabular">{distribution.usedCount}</p>
                    <p className="text-[10px] text-muted-foreground">已用</p>
                  </div>
                </div>
                <div className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
                  <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{formatDateTime(distribution.createdAt)} 发放</span>
                </div>
                {distribution.remark ? (
                  <p className="line-clamp-2 text-[11px] text-muted-foreground">
                    备注：{distribution.remark}
                  </p>
                ) : null}
              </div>
              <div className="flex items-center justify-end gap-2 border-t border-border/60 px-4 py-3">
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => setDeleting(distribution)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  删除发放
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (createMutation.isPending) return;
          setDialogOpen(open);
          if (!open) setFormError("");
        }}
        title="新建优惠券发放"
        description="用户领取后优惠券进入「未使用」，未在领取截止前领取的优惠券会自动过期。"
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setDialogOpen(false)}
              disabled={createMutation.isPending}
            >
              取消
            </Button>
            <Button onClick={submit} loading={createMutation.isPending}>
              确认发放
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>优惠券</Label>
              <CustomSelect
                className="w-full justify-between"
                options={couponOptions}
                value={form.couponId}
                placeholder="请选择要发放的优惠券"
                placeholderSelectable={false}
                searchable
                searchPlaceholder="搜索优惠券"
                onChange={(value) =>
                  setForm((current) => ({ ...current, couponId: value }))
                }
              />
              {selectedCoupon ? (
                <p className="text-[11px] text-muted-foreground">
                  {selectedCoupon.scopeType === "PRODUCT"
                    ? `适用商品：${selectedCoupon.productNames.join("、") || "指定商品"}`
                    : "全场通用"}
                  {selectedCoupon.validTo
                    ? ` · 有效期至 ${formatDateTime(selectedCoupon.validTo)}`
                    : ""}
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="distribution-title">发放标题（可选）</Label>
              <Input
                id="distribution-title"
                value={form.title}
                maxLength={100}
                placeholder="例如：周年庆专享券"
                onChange={(event) =>
                  setForm((current) => ({ ...current, title: event.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>发放人群</Label>
              <CustomSelect
                className="w-full justify-between"
                options={audienceOptions}
                value={form.audienceType}
                placeholderSelectable={false}
                onChange={(value) =>
                  setForm((current) => ({
                    ...current,
                    audienceType: value as CouponDistributionAudience,
                    userIds: value === "SPECIFIED" ? current.userIds : [],
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>领取截止</Label>
              <CustomSelect
                className="w-full justify-between"
                options={claimMinutesOptions}
                value={form.claimExpireMinutes}
                placeholderSelectable={false}
                onChange={(value) =>
                  setForm((current) => ({ ...current, claimExpireMinutes: value }))
                }
              />
            </div>
          </div>

          {form.audienceType === "NEW" ? (
            <p className="rounded-lg border border-primary/25 bg-primary/[0.055] px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
              新注册用户注册成功后会自动获得这张待领取优惠券，需在领取截止时间内领取。
            </p>
          ) : null}

          {form.audienceType === "SPECIFIED" ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>选择用户</Label>
                <span className="text-[11px] text-muted-foreground">
                  已选 {form.userIds.length} 位
                </span>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-8"
                  value={customerKeyword}
                  placeholder="搜索用户名、昵称、手机号或邮箱"
                  onChange={(event) => setCustomerKeyword(event.target.value)}
                />
              </div>
              <div className="max-h-48 overflow-y-auto rounded-lg border border-border/60 p-2">
                {customersQuery.isLoading ? (
                  <div className="space-y-2 p-1">
                    <Skeleton className="h-8 w-full" />
                    <Skeleton className="h-8 w-full" />
                  </div>
                ) : customersQuery.isError ? (
                  <ErrorState
                    compact
                    title="用户加载失败"
                    description={getErrorMessage(customersQuery.error)}
                    onRetry={() => void customersQuery.refetch()}
                  />
                ) : (customersQuery.data?.length ?? 0) === 0 ? (
                  <p className="px-2 py-4 text-center text-[11px] text-muted-foreground">
                    没有匹配的用户。
                  </p>
                ) : (
                  <div className="grid gap-1 sm:grid-cols-2">
                    {customersQuery.data?.map((customer) => (
                      <label
                        key={customer.id}
                        className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-muted/50"
                      >
                        <input
                          type="checkbox"
                          className="h-3.5 w-3.5 accent-primary"
                          checked={form.userIds.includes(customer.id)}
                          onChange={() => toggleCustomer(customer.id)}
                        />
                        <span className="min-w-0 truncate">
                          {customer.nickname || customer.username}
                        </span>
                        <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                          {customer.phone || customer.username}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="distribution-remark">备注（可选）</Label>
            <Textarea
              id="distribution-remark"
              rows={2}
              value={form.remark}
              maxLength={200}
              placeholder="例如：每日到店顾客专享，领取后 7 天内有效。"
              onChange={(event) =>
                setForm((current) => ({ ...current, remark: event.target.value }))
              }
            />
          </div>

          {formError ? (
            <p className="rounded-lg border border-destructive/30 bg-destructive/[0.06] px-3 py-2 text-xs text-destructive">
              {formError}
            </p>
          ) : null}
        </div>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="删除发放记录"
        description="删除后将移除该批次尚未领取的优惠券，已领取的优惠券不受影响。"
        confirmText="删除"
        destructive
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleting) deleteMutation.mutate(deleting.id);
        }}
      />
    </div>
  );
}
