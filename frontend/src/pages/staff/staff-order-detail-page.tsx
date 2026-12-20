import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CircleCheck,
  ClipboardList,
  FileQuestion,
  Flower2,
  Gift,
  Info,
  MapPin,
  MessageSquareText,
  Package,
  Palette,
  Phone,
  RotateCcw,
  Sprout,
  TicketPercent,
  Truck,
  UserRound,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { staffService } from "@/lib/services";
import { useAuthStore } from "@/stores/auth";
import { ApiError, getErrorMessage } from "@/lib/api-client";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { ERROR_CODES } from "@/lib/error-codes";
import { usePageTabTitle } from "@/hooks/use-page-tab-title";
import { useCouponQuantityLimitQuery } from "@/hooks/queries";
import { useStaffMenuAccess } from "@/hooks/use-staff-menu";
import { toast } from "@/stores/toast";
import type { FulfillmentNode, OrderStatus } from "@/types/api";
import { OrderStatusBadge, fulfillmentNodeLabel } from "@/components/domain/status-badge";
import { ProductImage } from "@/components/domain/product-image";
import { PaymentCountdown } from "@/components/domain/payment-countdown";
import { DeliveryMap } from "@/components/domain/delivery-map";
import { FulfillmentTimeline } from "@/components/domain/fulfillment-timeline";
import { InfoCard, SectionHeader } from "@/components/domain/section-card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton, TableSkeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Dialog } from "@/components/ui/dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

const nextNodeMap: Record<FulfillmentNode, FulfillmentNode | null> = {
  ACCEPTED: "PREPARING",
  PREPARING: "DELIVERING",
  DELIVERING: "SIGNED",
  SIGNED: null,
};

const statusHint: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "订单尚未支付。可以取消订单并回补库存。",
  PAID: "已支付，等待接单。未接单前可快速退款，接单后进入备花流程。",
  FULFILLING: "履约中。请按备花、配送、签收的顺序推进。",
  COMPLETED: "订单已完成并签收。",
  CANCELLED: "订单已取消，库存已回补。",
  AFTER_SALE: "用户已申请售后，请确认退款或拒绝并填写处理备注。",
  REFUNDED: "订单已退款，库存与销量已自动回补。",
};

type ActionDialog = "advance" | "cancel" | "quickRefund" | "approve" | "reject" | null;

const actionMeta: Record<
  Exclude<ActionDialog, null>,
  { title: string; description: string; confirmText: string; destructive?: boolean }
> = {
  advance: {
    title: "推进履约节点",
    description: "节点必须按顺序推进，操作会记录操作人与备注。",
    confirmText: "确认推进",
  },
  cancel: {
    title: "取消订单",
    description: "待支付订单会关闭支付并回补库存，优惠券会退回。",
    confirmText: "确认取消",
    destructive: true,
  },
  quickRefund: {
    title: "快速退款",
    description:
      "仅已支付且未接单的订单可以快速退款。退款后订单变为已退款，支付原路退回，库存与销量回补，本单使用的优惠券会自动退回。接单后不可快速退款。",
    confirmText: "确认快速退款",
    destructive: true,
  },
  approve: {
    title: "同意售后并退款",
    description: "订单将变为已退款，支付记录退回，库存回补并减少销量。此操作不可撤销。",
    confirmText: "同意退款",
    destructive: true,
  },
  reject: {
    title: "拒绝售后",
    description: "订单会回到已完成状态，售后备注会追加到订单中。",
    confirmText: "拒绝售后",
  },
};

interface StaffOrderDetailPageProps {
  admin?: boolean;
}

export function StaffOrderDetailPage({ admin = false }: StaffOrderDetailPageProps) {
  const params = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const backPath = admin ? "/admin/orders" : "/staff/orders";
  const backLabel = admin ? "返回订单总览" : "返回履约工作台";
  const orderId = Number(params.id);
  const validId = Number.isInteger(orderId) && orderId > 0;
  const [dialog, setDialog] = useState<ActionDialog>(null);
  const [remark, setRemark] = useState("");
  const [trackingNo, setTrackingNo] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [couponId, setCouponId] = useState("");
  const [couponQuantity, setCouponQuantity] = useState("1");
  const [couponClaimMinutes, setCouponClaimMinutes] = useState("0");
  const currentUser = useAuthStore((state) => state.user);
  const orderAccess = useStaffMenuAccess("staff.orders");
  const couponAccess = useStaffMenuAccess("staff.coupons");

  const order = useQuery({
    queryKey: queryKeys.staffOrder(orderId),
    queryFn: () => staffService.order(orderId),
    enabled: validId,
    refetchInterval: 30_000,
  });

  const orderData = order.data;
  usePageTabTitle(
    orderData
      ? `${admin ? "订单" : "履约"} · ${orderData.receiverName || orderData.orderNo.slice(-8)}`
      : undefined,
  );
  const showFulfillments = Boolean(
    orderData &&
      ["PAID", "FULFILLING", "COMPLETED", "AFTER_SALE", "REFUNDED"].includes(orderData.status),
  );

  const fulfillments = useQuery({
    queryKey: queryKeys.staffFulfillments(orderId),
    queryFn: () => staffService.fulfillments(orderId),
    enabled: validId && showFulfillments,
  });

  const canIssueCoupon =
    orderData?.status === "COMPLETED" && couponAccess.can("CREATE");
  const couponOptionsQuery = useQuery({
    queryKey: queryKeys.staffCouponOptions,
    queryFn: staffService.couponOptions,
    enabled: canIssueCoupon,
    staleTime: 5 * 60 * 1000,
  });
  const quantityLimitQuery = useCouponQuantityLimitQuery(canIssueCoupon);
  const maxCouponQuantity = quantityLimitQuery.data?.maxOrderIssueQuantity;
  const orderCouponsQuery = useQuery({
    queryKey: queryKeys.staffOrderCoupons(orderId),
    queryFn: () => staffService.orderCoupons(orderId),
    enabled: validId && canIssueCoupon,
  });
  const couponOptions = useMemo(
    () =>
      (couponOptionsQuery.data ?? []).map((coupon) => ({
        value: String(coupon.id),
        label:
          coupon.thresholdAmount > 0
            ? `${coupon.name} · 满${formatCurrency(coupon.thresholdAmount)}减${formatCurrency(coupon.discountAmount)}`
            : `${coupon.name} · 立减${formatCurrency(coupon.discountAmount)}`,
      })),
    [couponOptionsQuery.data],
  );
  const selectedCoupon = useMemo(
    () => (couponOptionsQuery.data ?? []).find((coupon) => String(coupon.id) === couponId),
    [couponOptionsQuery.data, couponId],
  );
  const couponClaimOptions = useMemo(() => {
    const base = [{ value: "0", label: "立即生效，无需领取" }];
    const preset = [30, 60, 180, 360, 720, 1440, 4320, 10080, 43200];
    const labels: Record<number, string> = {
      30: "30 分钟内领取",
      60: "1 小时内领取",
      180: "3 小时内领取",
      360: "6 小时内领取",
      720: "12 小时内领取",
      1440: "24 小时内领取",
      4320: "3 天内领取",
      10080: "7 天内领取",
      43200: "30 天内领取",
    };
    const limit = selectedCoupon?.effectiveValidTo
      ? new Date(selectedCoupon.effectiveValidTo).getTime()
      : null;
    const now = Date.now();
    return [
      ...base,
      ...preset
        .filter((minutes) => limit == null || now + minutes * 60_000 <= limit)
        .map((minutes) => ({ value: String(minutes), label: labels[minutes] })),
    ];
  }, [selectedCoupon]);

  const acceptedBy = useMemo(
    () =>
      fulfillments.data?.find((record) => record.node === "ACCEPTED")?.operatorName ?? null,
    [fulfillments.data],
  );

  const isAdvanceLocked = Boolean(
    orderData?.status === "FULFILLING" &&
      acceptedBy &&
      currentUser?.role !== "ADMIN" &&
      acceptedBy !== currentUser?.username,
  );

  const latestNode = useMemo<FulfillmentNode | null>(() => {
    const records = fulfillments.data ?? [];
    if (records.length === 0) return null;
    return records[records.length - 1].node;
  }, [fulfillments.data]);

  const nextNode = useMemo<FulfillmentNode | null>(
    () => (latestNode ? nextNodeMap[latestNode] : null),
    [latestNode],
  );

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.staffRoot });
    void queryClient.invalidateQueries({ queryKey: queryKeys.adminRoot });
    void queryClient.invalidateQueries({ queryKey: queryKeys.ordersRoot });
    void queryClient.invalidateQueries({ queryKey: queryKeys.orderRoot });
    void queryClient.invalidateQueries({ queryKey: queryKeys.fulfillmentsRoot });
    void queryClient.invalidateQueries({ queryKey: queryKeys.productsRoot });
    void queryClient.invalidateQueries({ queryKey: queryKeys.productRoot });
    void queryClient.invalidateQueries({ queryKey: queryKeys.couponsRoot });
  };

  const issueCoupon = useMutation({
    mutationFn: () =>
      staffService.issueCoupon(orderId, {
        couponId: Number(couponId),
        quantity: Number(couponQuantity),
        claimExpireMinutes:
          couponClaimMinutes === "0" ? undefined : Number(couponClaimMinutes),
      }),
    onSuccess: (coupons) => {
      setCouponId("");
      setCouponQuantity("1");
      setCouponClaimMinutes("0");
      toast.success(
        "优惠券已发放",
        `已向买家发放 ${coupons.length} 张「${coupons[0]?.name ?? "优惠券"}」。`,
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.staffOrderCoupons(orderId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.myCoupons });
    },
    onError: (error) => toast.error("发放优惠券失败", getErrorMessage(error)),
  });

  const accept = useMutation({
    mutationFn: () => staffService.accept(orderId),
    onSuccess: () => {
      toast.success("已接单", "请继续备花，并推进履约节点。");
      invalidate();
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === ERROR_CODES.ORDER_STATE_INVALID) {
        toast.error("订单状态已变化", "正在刷新订单。");
        void order.refetch();
        return;
      }
      toast.error("接单失败", getErrorMessage(error));
    },
  });

  const advance = useMutation({
    mutationFn: (node: FulfillmentNode) =>
      staffService.advance(orderId, {
        node,
        remark: remark.trim() || undefined,
        trackingNo: node === "DELIVERING" ? trackingNo.trim() || undefined : undefined,
      }),
    onSuccess: (_, node) => {
      toast.success(
        node === "SIGNED" ? "已签收，订单完成" : `已推进至${fulfillmentNodeLabel[node]}`,
        node === "SIGNED" ? "履约流程已全部完成。" : undefined,
      );
      closeDialog();
      invalidate();
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === ERROR_CODES.ORDER_ACCESS_DENIED) {
        toast.error("无法推进该订单", getErrorMessage(error));
        closeDialog();
        void fulfillments.refetch();
        return;
      }
      if (error instanceof ApiError && (error.code === ERROR_CODES.FULFILLMENT_STATE_INVALID || error.code === ERROR_CODES.FULFILLMENT_NODE_INVALID)) {
        toast.error("节点顺序或订单状态不允许", "正在刷新履约记录。");
        closeDialog();
        invalidate();
        return;
      }
      toast.error("推进节点失败", getErrorMessage(error));
    },
  });

  const cancel = useMutation({
    mutationFn: () => staffService.cancel(orderId, remark.trim() ? { reason: remark.trim() } : undefined),
    onSuccess: () => {
      toast.success("订单已取消", "支付与库存已自动处理。");
      closeDialog();
      invalidate();
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === ERROR_CODES.ORDER_STATE_INVALID) {
        toast.error("当前状态无法取消", "正在刷新订单。");
        closeDialog();
        invalidate();
        return;
      }
      toast.error("取消订单失败", getErrorMessage(error));
    },
  });

  const quickRefund = useMutation({
    mutationFn: () =>
      staffService.quickRefund(orderId, remark.trim() ? { reason: remark.trim() } : undefined),
    onSuccess: () => {
      toast.success("已快速退款", "支付、库存、销量与优惠券已自动处理。");
      closeDialog();
      invalidate();
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === ERROR_CODES.ORDER_STATE_INVALID) {
        toast.error("当前状态无法快速退款", "订单已接单或状态已变化，正在刷新订单。");
        closeDialog();
        invalidate();
        return;
      }
      toast.error("快速退款失败", getErrorMessage(error));
    },
  });

  const afterSale = useMutation({
    mutationFn: (approved: boolean) =>
      staffService.afterSale(orderId, { approved, remark: remark.trim() || undefined }),
    onSuccess: (_, approved) => {
      toast.success(
        approved ? "已同意售后" : "已拒绝售后",
        approved ? "订单已退款，库存已回补。" : "订单已回到已完成状态。",
      );
      closeDialog();
      invalidate();
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === ERROR_CODES.ORDER_STATE_INVALID) {
        toast.error("当前状态无法处理售后", "正在刷新订单。");
        closeDialog();
        invalidate();
        return;
      }
      toast.error("售后处理失败", getErrorMessage(error));
    },
  });

  const openDialog = (type: Exclude<ActionDialog, null>) => {
    setDialog(type);
    setRemark("");
    setTrackingNo("");
  };

  const closeDialog = () => {
    if (submitting) return;
    setDialog(null);
    setRemark("");
    setTrackingNo("");
  };

  const submitDialog = async () => {
    if (!dialog || !orderData) return;
    if (dialog === "cancel" && orderData.status !== "PENDING_PAYMENT") {
      toast.error("当前订单状态不能取消");
      return;
    }
    if (dialog === "quickRefund" && (orderData.status !== "PAID" || acceptedBy)) {
      toast.error("当前状态无法快速退款", "仅已支付且未接单的订单可以快速退款。");
      return;
    }
    if (dialog === "advance" && !nextNode) {
      toast.error("没有可推进的下一节点");
      return;
    }
    if (dialog === "advance" && isAdvanceLocked) {
      toast.error("无法推进该订单", "该订单已由其他店员接单，仅接单店员或管理员可继续。");
      closeDialog();
      return;
    }
    if (
      dialog === "advance" &&
      nextNode === "DELIVERING" &&
      orderData.deliveryType === "EXPRESS" &&
      !trackingNo.trim()
    ) {
      toast.error("请填写快递单号", "该订单超出同城配送范围，需登记快递单号。");
      return;
    }
    if ((dialog === "approve" || dialog === "reject") && orderData.status !== "AFTER_SALE") {
      toast.error("当前订单没有待处理的售后");
      return;
    }
    setSubmitting(true);
    try {
      if (dialog === "advance" && nextNode) {
        await advance.mutateAsync(nextNode);
      } else if (dialog === "cancel") {
        await cancel.mutateAsync();
      } else if (dialog === "quickRefund") {
        await quickRefund.mutateAsync();
      } else if (dialog === "approve" || dialog === "reject") {
        await afterSale.mutateAsync(dialog === "approve");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!validId) {
    return (
      <EmptyState
        icon={FileQuestion}
        title="订单不存在"
        description="链接中的订单编号无效。"
        action={<Button onClick={() => navigate(backPath)}>{backLabel}</Button>}
      />
    );
  }

  if (order.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-28 w-full rounded-xl" />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_390px]">
          <div className="ui-card p-4">
            <TableSkeleton rows={3} />
          </div>
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (order.isError) {
    const error = order.error instanceof ApiError ? order.error : null;
    if (error?.code === ERROR_CODES.ORDER_NOT_FOUND) {
      return (
        <EmptyState
          icon={FileQuestion}
          title="订单不存在"
          description="订单可能已被删除或编号有误。"
        action={<Button onClick={() => navigate(backPath)}>{backLabel}</Button>}
        />
      );
    }
    return (
      <ErrorState
        title="订单没送到"
        description={getErrorMessage(order.error)}
        onRetry={() => void order.refetch()}
      />
    );
  }

  if (!orderData) return null;

  const canOperate = orderAccess.can("CREATE");
  const canAccept = canOperate && orderData.status === "PAID";
  const canQuickRefund = canOperate && orderData.status === "PAID" && !acceptedBy;
  const canCancel = canOperate && orderData.status === "PENDING_PAYMENT";
  const canAdvance =
    canOperate && orderData.status === "FULFILLING" && !isAdvanceLocked;
  const canHandleAfterSale = canOperate && orderData.status === "AFTER_SALE";
  const meta = dialog ? actionMeta[dialog] : null;
  const nextLabel = nextNode ? fulfillmentNodeLabel[nextNode] : null;
  const itemCount = orderData.items.reduce((total, item) => total + item.quantity, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link to={backPath}>
            <ArrowLeft className="h-3.5 w-3.5" />
            {backLabel}
          </Link>
        </Button>
        <span className="font-mono-ui text-[11px] text-muted-foreground">
          {orderData.orderNo}
        </span>
      </div>

      <section className="ui-card relative overflow-hidden p-5 md:p-6">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(36rem 16rem at 100% 0%, color-mix(in oklab, var(--primary) 10%, transparent), transparent 70%)",
          }}
          aria-hidden
        />
        <div className="relative z-[1] flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ClipboardList className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold tracking-tight">
                  {admin ? "订单详情" : "履约详情"}
                </h1>
                <OrderStatusBadge status={orderData.status} label={orderData.statusLabel} />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{statusHint[orderData.status]}</p>
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                下单于 {formatDateTime(orderData.createdAt)} · 实付{" "}
                {formatCurrency(orderData.payAmount)}
              </p>
              {orderData.status === "PENDING_PAYMENT" && orderData.paymentExpireAt ? (
                <PaymentCountdown
                  className="mt-2"
                  expireAt={orderData.paymentExpireAt}
                  onExpire={() => {
                    toast.info("待支付订单已超时", "正在刷新订单状态。");
                    invalidate();
                    void order.refetch();
                  }}
                />
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canAccept ? (
              <Button onClick={() => accept.mutate()} loading={accept.isPending}>
                <Sprout className="h-4 w-4" />
                接单开始备花
              </Button>
            ) : null}
            {canQuickRefund ? (
              <Button variant="outline" onClick={() => openDialog("quickRefund")}>
                <RotateCcw className="h-4 w-4" />
                快速退款
              </Button>
            ) : null}
            {orderData.status === "FULFILLING" && isAdvanceLocked ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-warning/30 bg-warning/[0.08] px-2.5 py-1.5 text-[11px] text-warning">
                <Info className="h-3.5 w-3.5" />
                {acceptedBy} 已接单，仅接单店员或管理员可继续推进
              </span>
            ) : null}
            {canAdvance ? (
              <Button
                onClick={() => openDialog("advance")}
                disabled={!nextNode || fulfillments.isLoading}
              >
                <ArrowRight className="h-4 w-4" />
                {nextLabel ? `推进至${nextLabel}` : "没有下一节点"}
              </Button>
            ) : null}
            {canHandleAfterSale ? (
              <>
                <Button variant="destructive" onClick={() => openDialog("approve")}>
                  <CircleCheck className="h-4 w-4" />
                  同意退款
                </Button>
                <Button variant="outline" onClick={() => openDialog("reject")}>
                  <XCircle className="h-4 w-4" />
                  拒绝售后
                </Button>
              </>
            ) : null}
            {canCancel ? (
              <Button variant="outline" onClick={() => openDialog("cancel")}>
                取消订单
              </Button>
            ) : null}
          </div>
        </div>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_390px]">
        <div className="space-y-5">
          <section className="ui-card overflow-hidden">
            <div className="border-b border-border/60 px-5 py-4">
              <SectionHeader
                icon={Flower2}
                title="花礼清单"
                subtitle="按订单快照展示花材、包装与规格，便于备花核对。"
                tone="rose"
                action={<Badge variant="secondary">共 {itemCount} 件</Badge>}
              />
            </div>
            <ul className="divide-y divide-border/60">
              {orderData.items.map((item) => {
                const flowerTokens = splitFlowerSummary(item.flowerSummary);
                return (
                  <li key={item.id} className="px-5 py-5">
                    <div className="flex flex-wrap items-start gap-4">
                      <ProductImage
                        src={item.productImage}
                        alt={item.productName}
                        seed={item.productName}
                        className="h-20 w-20 shrink-0 rounded-xl border border-border/60 shadow-sm"
                        iconClassName="h-7 w-7"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/products/${item.productId}`}
                            className="line-clamp-1 text-[15px] font-semibold hover:text-primary"
                          >
                            {item.productName}
                          </Link>
                          <Badge
                            variant="secondary"
                            className="bg-flower-rose/10 text-flower-rose"
                          >
                            {item.category}
                          </Badge>
                        </div>
                        <p className="mt-1 text-[11px] text-muted-foreground tabular">
                          单价：{formatCurrency(item.unitPrice)} × {item.quantity}
                        </p>
                      </div>
                      <div className="ml-auto text-right">
                        <p className="text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                          小计
                        </p>
                        <p className="mt-0.5 text-base font-semibold tabular">
                          {formatCurrency(item.subtotal)}
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 rounded-xl border border-flower-amber/25 bg-flower-amber/[0.08] px-3.5 py-3">
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold text-flower-amber">
                        <Flower2 className="h-3.5 w-3.5" />
                        包含花材
                      </p>
                      {flowerTokens.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {flowerTokens.map((token, index) => (
                            <span
                              key={`${token}-${index}`}
                              className="rounded-lg border border-flower-amber/20 bg-card/70 px-2.5 py-1 text-[11px] text-foreground/80"
                            >
                              {token}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-1.5 text-xs text-muted-foreground">
                          未记录花材，请按商品名与规格备花。
                        </p>
                      )}
                    </div>
                    <div className="mt-3 grid gap-2 sm:grid-cols-3">
                      <ItemMeta
                        icon={Palette}
                        label="包装色系"
                        value={item.wrapName || "花艺师搭配"}
                      />
                      <ItemMeta
                        icon={Package}
                        label="规格"
                        value={item.specName || "基础款"}
                      />
                      <ItemMeta
                        icon={Gift}
                        label="随赠配件"
                        value={item.giftAccessories?.trim() || "无"}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="flex items-center justify-between border-t border-border/60 px-5 py-4">
              <span className="text-sm font-medium">实付金额</span>
              <span className="text-lg font-semibold tabular text-flower-rose">
                {formatCurrency(orderData.payAmount)}
              </span>
            </div>
            <div className="border-t border-border/60 px-5 py-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold tracking-tight">
                  <MapPin className="h-4 w-4 text-primary" />
                  配送地图
                </h3>
                {typeof orderData.receiverLongitude === "number" &&
                typeof orderData.receiverLatitude === "number" ? (
                  <span className="font-mono-ui text-[11px] text-muted-foreground">
                    {orderData.receiverLongitude.toFixed(6)},{" "}
                    {orderData.receiverLatitude.toFixed(6)}
                  </span>
                ) : null}
              </div>
              <DeliveryMap
                longitude={orderData.receiverLongitude}
                latitude={orderData.receiverLatitude}
                address={orderData.receiverAddress}
                storeLongitude={orderData.storeLongitude}
                storeLatitude={orderData.storeLatitude}
                storeAddress={orderData.storeAddress}
                enableTools
                enableAnnotations
                height={360}
              />
            </div>
          </section>

          <section className="ui-card overflow-hidden">
            <div className="border-b border-border/60 px-5 py-4">
              <SectionHeader
                icon={Sprout}
                title="履约轨迹"
                subtitle="按接单、备花、配送、签收的顺序推进。"
                tone="leaf"
                action={
                  fulfillments.isFetching ? (
                    <span className="text-[11px] text-muted-foreground">同步中…</span>
                  ) : undefined
                }
              />
            </div>
            <div className="px-5 py-4">
              {!showFulfillments ? (
                <div className="rounded-xl border border-dashed border-border/70 px-4 py-6 text-center">
                  <p className="text-sm font-medium">尚未开始履约</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    待支付或已取消订单没有履约记录。
                  </p>
                </div>
              ) : fulfillments.isLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-24 w-full" />
                </div>
              ) : fulfillments.isError ? (
                <ErrorState
                  compact
                  title="履约记录暂时不可用"
                  description={getErrorMessage(fulfillments.error)}
                  onRetry={() => void fulfillments.refetch()}
                />
              ) : (
                <>
                  <FulfillmentTimeline records={fulfillments.data ?? []} />
                  {latestNode ? (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                      <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        {latestNode === "SIGNED" ? (
                          <CircleCheck className="h-3.5 w-3.5 text-success" />
                        ) : latestNode === "DELIVERING" ? (
                          <Truck className="h-3.5 w-3.5" />
                        ) : (
                          <Sprout className="h-3.5 w-3.5" />
                        )}
                        当前节点：
                        <span className="font-medium text-foreground">
                          {fulfillmentNodeLabel[latestNode]}
                        </span>
                      </span>
                      {nextLabel ? (
                        <span className="text-[11px] text-muted-foreground">
                          下一步：
                          <span className="font-medium text-foreground">{nextLabel}</span>
                        </span>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">已全部完成</span>
                      )}
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </section>

        </div>

        <aside className="space-y-5">
          <section className="ui-card overflow-hidden">
            <div className="border-b border-border/60 px-5 py-4">
              <SectionHeader
                icon={Package}
                title="收花信息"
                tone="primary"
                action={
                  <Badge variant="secondary" className="bg-primary/10 text-primary">
                    配送信息
                  </Badge>
                }
              />
            </div>
            <div className="space-y-3 p-5">
              <div className="grid grid-cols-2 gap-3">
                <InfoCard icon={Truck} label="配送方式">
                  {orderData.deliveryTypeLabel}
                  {typeof orderData.deliveryDistanceKm === "number" ? (
                    <span className="ml-1 text-[11px] text-muted-foreground">
                      约 {orderData.deliveryDistanceKm.toFixed(1)} km
                    </span>
                  ) : null}
                </InfoCard>
                <InfoCard icon={Package} label="快递单号">
                  {orderData.trackingNo ? (
                    <span className="font-mono-ui break-all">{orderData.trackingNo}</span>
                  ) : (
                    "—"
                  )}
                </InfoCard>
              </div>
              {orderData.storeName ? (
                <InfoCard icon={MapPin} label="发货店铺">
                  <span className="leading-relaxed">
                    {orderData.storeName}
                    {orderData.storeAddress ? (
                      <span className="mt-0.5 block text-[11px] text-muted-foreground">
                        {orderData.storeAddress}
                      </span>
                    ) : null}
                  </span>
                </InfoCard>
              ) : null}
              {orderData.deliveryAt ? (
                <div className="rounded-xl border border-warning/30 bg-warning/[0.08] px-3.5 py-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-medium text-warning">
                    <CalendarClock className="h-3.5 w-3.5" />
                    预约送达时间
                  </p>
                  <p className="mt-1 text-sm font-semibold tabular">
                    {formatDateTime(orderData.deliveryAt)}
                  </p>
                </div>
              ) : null}
              <div className="grid grid-cols-2 gap-3">
                <InfoCard icon={UserRound} label="收花人">
                  {orderData.receiverName}
                </InfoCard>
                <InfoCard icon={Phone} label="联系电话">
                  <span className="tabular">{orderData.receiverPhone}</span>
                </InfoCard>
              </div>
              <InfoCard icon={MapPin} label="送达地址">
                <span className="leading-relaxed">{orderData.receiverAddress}</span>
              </InfoCard>
              {orderData.greetingCard ? (
                <div className="rounded-xl border border-flower-rose/25 bg-flower-rose/[0.07] px-3.5 py-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-medium text-flower-rose">
                    <MessageSquareText className="h-3.5 w-3.5" />
                    贺卡留言
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-foreground/80">
                    “{orderData.greetingCard}”
                  </p>
                </div>
              ) : null}
              {orderData.remark ? (
                <div className="rounded-xl border border-border/50 bg-muted/25 px-3.5 py-3">
                  <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <MessageSquareText className="h-3.5 w-3.5" />
                    用户备注
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-foreground/80">
                    {orderData.remark}
                  </p>
                </div>
              ) : null}
              {orderData.cancelReason ? (
                <div className="rounded-xl border border-warning/30 bg-warning/[0.06] px-3.5 py-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-medium text-warning">
                    <XCircle className="h-3.5 w-3.5" />
                    取消原因
                  </p>
                  <p className="mt-1 text-xs leading-relaxed">{orderData.cancelReason}</p>
                </div>
              ) : null}
              {orderData.afterSaleReason ? (
                <div className="rounded-xl border border-warning/30 bg-warning/[0.06] px-3.5 py-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-medium text-warning">
                    <MessageSquareText className="h-3.5 w-3.5" />
                    售后说明
                  </p>
                  <p className="mt-1 text-xs leading-relaxed">{orderData.afterSaleReason}</p>
                </div>
              ) : null}
            </div>
          </section>

          <section className="ui-card p-5">
            <SmallSectionHeader icon={ClipboardList} title="订单信息" />
            <dl className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">买家昵称</dt>
                <dd>{orderData.buyerNickname || "—"}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">买家电话</dt>
                <dd className="tabular">{orderData.buyerPhone || "—"}</dd>
              </div>
              <div className="flex items-start justify-between gap-3 border-t border-border/60 pt-2.5">
                <dt className="shrink-0 text-muted-foreground">订单编号</dt>
                <dd className="font-mono-ui break-all text-right text-[11px]">
                  {orderData.orderNo}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">下单时间</dt>
                <dd>{formatDateTime(orderData.createdAt)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">支付时间</dt>
                <dd>{formatDateTime(orderData.paidAt)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">完成时间</dt>
                <dd>{formatDateTime(orderData.completedAt)}</dd>
              </div>
              <div className="flex items-center justify-between border-t border-border/60 pt-2.5">
                <dt className="text-muted-foreground">商品总额</dt>
                <dd className="tabular">{formatCurrency(orderData.totalAmount)}</dd>
              </div>
              {orderData.discountAmount > 0 ? (
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">
                    优惠 · {orderData.couponName || "优惠券"}
                  </dt>
                  <dd className="tabular text-success">
                    -{formatCurrency(orderData.discountAmount)}
                  </dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between">
                <dt className="font-medium">实付金额</dt>
                <dd className="text-sm font-semibold tabular">
                  {formatCurrency(orderData.payAmount)}
                </dd>
              </div>
            </dl>
          </section>

          {canIssueCoupon ? (
            <section className="ui-card p-5">
              <SmallSectionHeader icon={TicketPercent} title="优惠券发放" />
              <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                订单已完成，可按数量向买家发放启用中的优惠券，数量上限为 1 亿张。同一订单同一优惠券只能发放一次。
              </p>
              <div className="mt-3 space-y-2">
                <CustomSelect
                  className="w-full justify-between"
                  options={couponOptions}
                  value={couponId}
                  onChange={(value) => {
                    setCouponId(value);
                    setCouponClaimMinutes("0");
                  }}
                  placeholder={
                    couponOptionsQuery.isLoading ? "加载优惠券…" : "选择优惠券"
                  }
                  placeholderSelectable={false}
                  disabled={couponOptionsQuery.isLoading || couponOptions.length === 0}
                />
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">发放数量</Label>
                    <Input
                      type="number"
                      min={1}
                      max={maxCouponQuantity ?? undefined}
                      value={couponQuantity}
                      onChange={(event) => setCouponQuantity(event.target.value)}
                    />
                    {maxCouponQuantity != null ? (
                      <p className="text-[10px] text-muted-foreground">
                        上限{" "}
                        {maxCouponQuantity >= 100_000_000
                          ? "1亿"
                          : maxCouponQuantity.toLocaleString("zh-CN")}
                        张
                      </p>
                    ) : null}
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">领取截止</Label>
                    <CustomSelect
                      className="w-full justify-between"
                      options={couponClaimOptions}
                      value={couponClaimMinutes}
                      placeholderSelectable={false}
                      disabled={!selectedCoupon}
                      onChange={setCouponClaimMinutes}
                    />
                  </div>
                </div>
                <Button
                  size="sm"
                  className="w-full"
                  disabled={
                    !couponId ||
                    !Number.isInteger(Number(couponQuantity)) ||
                    Number(couponQuantity) < 1 ||
                    (maxCouponQuantity != null &&
                      Number(couponQuantity) > maxCouponQuantity)
                  }
                  loading={issueCoupon.isPending}
                  onClick={() => issueCoupon.mutate()}
                >
                  发放
                </Button>
              </div>
              {!couponOptionsQuery.isLoading && couponOptions.length === 0 ? (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  暂无启用中的优惠券，请先到优惠券管理中创建。
                </p>
              ) : null}
              <div className="mt-3 space-y-2">
                {orderCouponsQuery.isLoading ? (
                  <Skeleton className="h-10 w-full" />
                ) : (orderCouponsQuery.data ?? []).length === 0 ? (
                  <p className="text-[11px] text-muted-foreground">本订单暂未发放优惠券。</p>
                ) : (
                  (orderCouponsQuery.data ?? []).map((coupon) => (
                    <div
                      key={coupon.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/20 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium">{coupon.name}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {formatDateTime(coupon.issuedAt)}
                        </p>
                      </div>
                      <Badge
                        variant={coupon.status === "USED" ? "secondary" : "success"}
                        className="shrink-0"
                      >
                        {coupon.statusLabel}
                      </Badge>
                    </div>
                  ))
                )}
              </div>
            </section>
          ) : null}

          <section className="ui-card p-5">
            <SmallSectionHeader icon={Info} title="履约提示" />
            <ul className="mt-3 space-y-2 text-[11px] leading-relaxed text-muted-foreground">
              <li>· 只有已支付订单可以接单，接单后订单进入履约中。</li>
              <li>· 接单后仅接单店员可继续推进，管理员可代为操作。</li>
              <li>· 节点必须按备花、配送、签收顺序推进。</li>
              <li>· 签收后订单自动完成，用户即可评价与申请售后。</li>
              <li>· 已支付未接单可快速退款，接单后需完成履约再走售后流程。</li>
              <li>· 取消、快速退款与售后会同步回补库存、退款并调整销量。</li>
            </ul>
          </section>
        </aside>
      </div>

      <Dialog
        open={Boolean(dialog)}
        onOpenChange={(open) => {
          if (!open) closeDialog();
        }}
        title={meta?.title ?? ""}
        description={meta?.description}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={closeDialog} disabled={submitting}>
              取消
            </Button>
            <Button
              variant={meta?.destructive ? "destructive" : "default"}
              onClick={submitDialog}
              loading={submitting}
              disabled={
                (dialog === "advance" && !nextNode) ||
                (dialog === "approve" && !orderData.afterSaleReason)
              }
            >
              {meta?.confirmText ?? "确认"}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {dialog === "advance" ? (
            <div className="flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-2.5 text-xs">
              <Badge variant="secondary">
                {latestNode ? fulfillmentNodeLabel[latestNode] : "未接单"}
              </Badge>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
              <Badge>{nextLabel ?? "完成"}</Badge>
            </div>
          ) : null}
          {dialog === "advance" &&
          nextNode === "DELIVERING" &&
          orderData.deliveryType === "EXPRESS" ? (
            <div className="space-y-1.5">
              <Label htmlFor="staff-tracking-no">快递单号 *</Label>
              <Input
                id="staff-tracking-no"
                value={trackingNo}
                onChange={(event) => setTrackingNo(event.target.value)}
                maxLength={50}
                placeholder="例如：SF1234567890"
              />
              <p className="text-[11px] text-muted-foreground">
                该订单超出同城配送范围，登记单号后顾客可在订单详情查看。
              </p>
            </div>
          ) : null}
          {dialog === "approve" || dialog === "reject" ? (
            <div className="rounded-lg border border-warning/30 bg-warning/[0.06] px-3 py-2.5 text-xs leading-relaxed">
              <p className="font-medium">用户售后原因</p>
              <p className="mt-1 text-muted-foreground">{orderData.afterSaleReason || "—"}</p>
            </div>
          ) : null}
          {dialog === "quickRefund" ? (
            <div className="rounded-lg border border-warning/30 bg-warning/[0.06] px-3 py-2.5 text-xs leading-relaxed">
              <p className="font-medium">退款金额 {formatCurrency(orderData.payAmount)}</p>
              <p className="mt-1 text-muted-foreground">
                退款后订单变为已退款，库存、销量与本单使用的优惠券会自动恢复。接单后不可快速退款。
              </p>
            </div>
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor="staff-remark">
              {dialog === "cancel"
                ? "取消原因（选填）"
                : dialog === "quickRefund"
                  ? "退款原因（选填）"
                  : "处理备注（选填）"}
            </Label>
            <Textarea
              id="staff-remark"
              value={remark}
              onChange={(event) => setRemark(event.target.value)}
              maxLength={200}
              placeholder={
                dialog === "advance"
                  ? "例如：花材已备齐，配送员已取花"
                  : dialog === "quickRefund"
                    ? "例如：客户临时取消，未接单前快速退款"
                    : dialog === "approve"
                      ? "可说明退款安排"
                      : "可记录沟通情况"
              }
              className="min-h-20"
              data-autofocus
            />
            <p className="text-right text-[11px] text-muted-foreground tabular">
              {remark.length}/200
            </p>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

function ItemMeta({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-border/50 bg-muted/25 px-3 py-2.5">
      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary/70" />
      <div className="min-w-0">
        <p className="text-[10px] tracking-[0.12em] text-muted-foreground uppercase">{label}</p>
        <p className="mt-0.5 break-words text-xs leading-relaxed text-foreground/85">{value}</p>
      </div>
    </div>
  );
}

function SmallSectionHeader({ icon: Icon, title }: { icon: LucideIcon; title: string }) {
  return (
    <h2 className="flex items-center gap-2 text-sm font-semibold tracking-tight">
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-muted/60 text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
      </span>
      {title}
    </h2>
  );
}

function splitFlowerSummary(value?: string) {
  if (!value?.trim()) return [];
  return value
    .split(/[、,，/]/)
    .map((part) => part.trim().replace(/\s*×\s*/g, " ×"))
    .filter(Boolean);
}
