import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarClock,
  CreditCard,
  FileQuestion,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Package,
  Phone,
  ReceiptText,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
  UserRound,
  XCircle,
} from "lucide-react";
import { orderService, paymentService } from "@/lib/services";
import { ApiError, getErrorMessage } from "@/lib/api-client";
import { formatCurrency, formatDateTime, formatMoney } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { ERROR_CODES } from "@/lib/error-codes";
import { QUICK_REFUND_NOTICE, QUICK_REFUND_SUCCESS } from "@/lib/ui-copy";
import { toast } from "@/stores/toast";
import type { OrderVO, PaymentVO } from "@/types/api";
import { useDict } from "@/hooks/queries";
import { usePageTabTitle } from "@/hooks/use-page-tab-title";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/domain/status-badge";
import { ProductImage } from "@/components/domain/product-image";
import { PaymentCountdown } from "@/components/domain/payment-countdown";
import { CustomerServiceChat } from "@/components/domain/customer-service-chat";
import { FulfillmentTimeline } from "@/components/domain/fulfillment-timeline";
import { DeliveryMap } from "@/components/domain/delivery-map";
import { InfoCard, SectionHeader } from "@/components/domain/section-card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton, TableSkeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

const statusHint: Record<OrderVO["status"], string> = {
  PENDING_PAYMENT: "订单已创建，请完成支付后等待接单。",
  PAID: "支付已完成，等待花艺师接单。未接单前可快速退款。",
  FULFILLING: "花礼正在准备或配送，可以在下方查看履约轨迹。",
  COMPLETED: "订单已签收完成。欢迎分享真实评价，或申请售后。",
  CANCELLED: "订单已取消，库存已自动回补。",
  AFTER_SALE: "售后申请处理中，请留意店员联系。",
  REFUNDED: "订单已退款，款项按支付渠道规则处理。",
};

export function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const dict = useDict();
  const orderId = Number(params.id);
  const validId = Number.isInteger(orderId) && orderId > 0;
  const [payment, setPayment] = useState<PaymentVO | null>(null);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payLoading, setPayLoading] = useState(false);
  const [actionDialog, setActionDialog] = useState<
    "cancel" | "after-sale" | "quick-refund" | null
  >(null);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [consultOpen, setConsultOpen] = useState(false);
  const autoPayRef = useRef(false);

  const order = useQuery({
    queryKey: queryKeys.order(orderId),
    queryFn: () => orderService.detail(orderId),
    enabled: validId,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "PENDING_PAYMENT" || status === "PAID" || status === "FULFILLING"
        ? 20_000
        : false;
    },
  });

  const orderData = order.data;
  usePageTabTitle(
    orderData
      ? `订单 · ${orderData.receiverName || orderData.orderNo.slice(-8)}`
      : undefined,
  );
  const consultContext = orderData
    ? { type: "ORDER" as const, orderId: orderData.id }
    : null;

  const paymentQuery = useQuery({
    queryKey: queryKeys.payment(orderId),
    queryFn: () => paymentService.byOrder(orderId),
    enabled: validId && Boolean(orderData),
    staleTime: 10_000,
  });

  const fulfillments = useQuery({
    queryKey: queryKeys.fulfillments(orderId),
    queryFn: () => orderService.fulfillments(orderId),
    enabled:
      validId &&
      Boolean(orderData) &&
      ["PAID", "FULFILLING", "COMPLETED", "AFTER_SALE", "REFUNDED"].includes(
        orderData?.status ?? "",
      ),
  });

  useEffect(() => {
    if (paymentQuery.data) setPayment(paymentQuery.data);
  }, [paymentQuery.data]);

  const invalidateOrder = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.ordersRoot });
    void queryClient.invalidateQueries({ queryKey: queryKeys.order(orderId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.payment(orderId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.fulfillments(orderId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.couponsRoot });
    void queryClient.invalidateQueries({ queryKey: queryKeys.productsRoot });
    void queryClient.invalidateQueries({ queryKey: queryKeys.productRoot });
    void queryClient.invalidateQueries({ queryKey: queryKeys.recommendationsRoot });
    void queryClient.invalidateQueries({ queryKey: queryKeys.hotProducts });
    void queryClient.invalidateQueries({ queryKey: queryKeys.staffRoot });
    void queryClient.invalidateQueries({ queryKey: queryKeys.adminRoot });
  }, [orderId, queryClient]);

  const startPayment = useCallback(async () => {
    if (!orderData || orderData.status !== "PENDING_PAYMENT") return;
    const existing = payment ?? paymentQuery.data;
    if (existing?.status === "SUCCESS") {
      void order.refetch();
      toast.info("订单已支付", "正在同步最新状态。");
      return;
    }
    if (existing?.status === "PENDING") {
      setPayment(existing);
      setPaymentOpen(true);
      return;
    }
    setPayLoading(true);
    try {
      const record = await paymentService.create(orderId);
      setPayment(record);
      void queryClient.setQueryData(queryKeys.payment(orderId), record);
      setPaymentOpen(true);
    } catch (error) {
      if (error instanceof ApiError && error.code === ERROR_CODES.ORDER_PAYMENT_EXPIRED) {
        toast.error("支付时间已到", "订单已自动取消，请重新下单。");
        invalidateOrder();
        void order.refetch();
      } else if (error instanceof ApiError && error.code === ERROR_CODES.ORDER_STATE_INVALID) {
        toast.error("当前订单状态无法支付", "正在刷新订单。");
        void order.refetch();
      } else {
        toast.error("发起支付失败", getErrorMessage(error));
      }
    } finally {
      setPayLoading(false);
    }
  }, [invalidateOrder, order, orderData, orderId, payment, paymentQuery.data, queryClient]);

  useEffect(() => {
    if (searchParams.get("pay") !== "1" || autoPayRef.current) return;
    if (!orderData || !paymentQuery.isFetched) return;
    autoPayRef.current = true;
    const next = new URLSearchParams(searchParams);
    next.delete("pay");
    setSearchParams(next, { replace: true });
    if (orderData.status === "PENDING_PAYMENT") void startPayment();
  }, [orderData, paymentQuery.isFetched, searchParams, setSearchParams, startPayment]);

  const cancelMutation = useMutation({
    mutationFn: (cancelReason: string) =>
      orderService.cancel(orderId, cancelReason ? { reason: cancelReason } : undefined),
    onSuccess: () => {
      toast.success("订单已取消", "库存已自动回补。");
      setActionDialog(null);
      setReason("");
      invalidateOrder();
    },
    onError: (error) => toast.error("取消订单失败", getErrorMessage(error)),
  });

  const quickRefundMutation = useMutation({
    mutationFn: () => orderService.quickRefund(orderId),
    onSuccess: () => {
      toast.success("已快速退款", QUICK_REFUND_SUCCESS);
      setActionDialog(null);
      setReason("");
      invalidateOrder();
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === ERROR_CODES.ORDER_STATE_INVALID) {
        toast.error("当前状态无法快速退款", "订单已接单或状态已变化，正在刷新订单。");
        setActionDialog(null);
        setReason("");
        invalidateOrder();
        void order.refetch();
        return;
      }
      toast.error("快速退款失败", getErrorMessage(error));
    },
  });

  const afterSaleMutation = useMutation({
    mutationFn: (saleReason: string) =>
      orderService.afterSale(orderId, { reason: saleReason }),
    onSuccess: () => {
      toast.success("售后申请已提交", "店员会尽快联系你确认处理方式。");
      setActionDialog(null);
      setReason("");
      invalidateOrder();
    },
    onError: (error) => toast.error("提交售后申请失败", getErrorMessage(error)),
  });

  const closeActionDialog = () => {
    if (submitting) return;
    setActionDialog(null);
    setReason("");
  };

  const submitAction = async () => {
    if (!actionDialog) return;
    if (actionDialog === "after-sale" && !reason.trim()) {
      toast.error("请填写售后原因");
      return;
    }
    setSubmitting(true);
    try {
      if (actionDialog === "cancel") {
        await cancelMutation.mutateAsync(reason.trim());
      } else if (actionDialog === "quick-refund") {
        await quickRefundMutation.mutateAsync();
      } else {
        await afterSaleMutation.mutateAsync(reason.trim());
      }
    } finally {
      setSubmitting(false);
    }
  };

  const confirmPayment = async () => {
    if (!payment) return;
    setPaying(true);
    try {
      const record = await paymentService.mockCallback(payment.paymentNo);
      setPayment(record);
      setPaymentOpen(false);
      toast.success("支付完成", "花艺师马上开始准备。");
      invalidateOrder();
      void order.refetch();
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === ERROR_CODES.PAYMENT_DUPLICATE) {
          toast.info("订单已支付", "无需重复支付。");
          setPaymentOpen(false);
          invalidateOrder();
          void order.refetch();
        } else if (error.code === ERROR_CODES.ORDER_PAYMENT_EXPIRED) {
          toast.error("支付时间已到", "订单已自动取消，请重新下单。");
          setPaymentOpen(false);
          invalidateOrder();
          void order.refetch();
        } else if (error.code === ERROR_CODES.ORDER_STATE_INVALID || error.code === ERROR_CODES.PAYMENT_STATE_INVALID) {
          toast.error("当前状态无法完成支付", "正在刷新订单与支付状态。");
          setPaymentOpen(false);
          invalidateOrder();
          void order.refetch();
        } else {
          toast.error("支付未完成", getErrorMessage(error, "支付未完成，请稍后重试。"));
        }
      } else {
        toast.error("支付未完成", "请稍后重试。");
      }
    } finally {
      setPaying(false);
    }
  };

  if (!validId) {
    return (
      <EmptyState
        icon={FileQuestion}
        title="订单不存在"
        description="链接中的订单编号无效。"
        action={<Button onClick={() => navigate("/orders")}>返回订单列表</Button>}
      />
    );
  }

  if (order.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-28 w-full rounded-xl" />
        <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
          <div className="ui-card p-4">
            <TableSkeleton rows={3} />
          </div>
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (order.isError) {
    const apiError = order.error instanceof ApiError ? order.error : null;
    const notFound = apiError?.code === ERROR_CODES.ORDER_NOT_FOUND;
    if (notFound) {
      return (
        <EmptyState
          icon={FileQuestion}
          title="订单不存在"
          description="订单可能已被删除，或链接有误。"
          action={<Button onClick={() => navigate("/orders")}>返回订单列表</Button>}
        />
      );
    }
    return (
      <ErrorState
        title={apiError?.code === ERROR_CODES.ORDER_ACCESS_DENIED ? "无权查看该订单" : "订单加载失败"}
        description={getErrorMessage(order.error)}
        onRetry={() => void order.refetch()}
      />
    );
  }

  if (!orderData) return null;

  const pending = orderData.status === "PENDING_PAYMENT";
  const completed = orderData.status === "COMPLETED";
  const canAfterSale = completed;
  const showFulfillment = ["PAID", "FULFILLING", "COMPLETED", "AFTER_SALE", "REFUNDED"].includes(
    orderData.status,
  );
  const unreviewedCount = orderData.items.filter((item) => !item.reviewed).length;
  const paymentRecord = payment ?? paymentQuery.data;

  const handlePaymentExpired = () => {
    setPaymentOpen(false);
    toast.info("支付时间已到", "订单已自动取消，正在刷新状态。");
    invalidateOrder();
    void order.refetch();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/orders">
            <ArrowLeft className="h-3.5 w-3.5" />
            返回订单列表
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
        <div className="relative z-[1] flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ReceiptText className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold tracking-tight">订单详情</h1>
                <OrderStatusBadge status={orderData.status} label={orderData.statusLabel} />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {statusHint[orderData.status]}
              </p>
              <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <CalendarClock className="h-3 w-3" />
                下单于 {formatDateTime(orderData.createdAt)}
              </p>
              {pending && orderData.paymentExpireAt ? (
                <PaymentCountdown
                  className="mt-2"
                  expireAt={orderData.paymentExpireAt}
                  onExpire={handlePaymentExpired}
                />
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => setConsultOpen(true)}>
              <MessageCircle className="h-4 w-4" />
              咨询客服
            </Button>
            {pending ? (
              <>
                <Button onClick={() => void startPayment()} loading={payLoading || paying}>
                  <CreditCard className="h-4 w-4" />
                  {paymentRecord?.status === "PENDING" ? "继续支付" : "立即支付"}
                </Button>
                <Button variant="outline" onClick={() => setActionDialog("cancel")}>
                  取消订单
                </Button>
              </>
            ) : null}
            {orderData.status === "PAID" ? (
              <Button variant="outline" onClick={() => setActionDialog("quick-refund")}>
                <RotateCcw className="h-4 w-4" />
                快速退款
              </Button>
            ) : null}
            {canAfterSale ? (
              <>
                <Button variant="outline" onClick={() => setActionDialog("after-sale")}>
                  <MessageSquareText className="h-4 w-4" />
                  申请售后
                </Button>
                {unreviewedCount > 0 ? (
                  <Button asChild>
                    <Link to={`/reviews?orderId=${orderData.id}`}>
                      <Star className="h-4 w-4" />
                      去评价（{unreviewedCount}）
                    </Link>
                  </Button>
                ) : null}
              </>
            ) : null}
          </div>
        </div>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <section className="ui-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-border/60 px-5 py-3.5">
              <h2 className="text-base font-semibold tracking-tight">花礼清单</h2>
              <span className="text-xs text-muted-foreground">
                共 {orderData.items.length} 种
              </span>
            </div>
            <ul className="max-h-96 divide-y divide-border/60 overflow-y-auto overscroll-contain">
              {orderData.items.map((item) => (
                <li key={item.id} className="flex items-start gap-3 px-5 py-4">
                  <Link to={`/products/${item.productId}`} className="shrink-0">
                    <ProductImage
                      src={item.productImage}
                      alt={item.productName}
                      seed={item.productName}
                      className="h-20 w-16 rounded-lg"
                      iconClassName="h-6 w-6"
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={`/products/${item.productId}`}
                          className="line-clamp-1 text-sm font-medium hover:text-primary"
                        >
                          {item.productName}
                        </Link>
                        {item.specName || item.wrapName ? (
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {[item.specName, item.wrapName].filter(Boolean).join(" / ")}
                          </p>
                        ) : null}
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span>{item.category}</span>
                          <span className="tabular">
                            {formatCurrency(item.unitPrice)} × {item.quantity}
                          </span>
                        </div>
                        {completed ? (
                          <div className="mt-2">
                            {item.reviewed ? (
                              <Badge variant="success">已评价</Badge>
                            ) : (
                              <Button size="sm" variant="outline" asChild>
                                <Link
                                  to={`/reviews?orderId=${orderData.id}&orderItemId=${item.id}`}
                                >
                                  <Star className="h-3.5 w-3.5" />
                                  评价这件花礼
                                </Link>
                              </Button>
                            )}
                          </div>
                        ) : null}
                      </div>
                      <span className="text-sm font-semibold tabular">
                        {formatCurrency(item.subtotal)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="space-y-1.5 border-t border-border/60 bg-muted/20 px-5 py-3.5 text-sm">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>商品总额</span>
                <span className="tabular">{formatCurrency(orderData.totalAmount)}</span>
              </div>
              {orderData.discountAmount > 0 ? (
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>优惠 · {orderData.couponName || "优惠券"}</span>
                  <span className="tabular text-success">
                    -{formatCurrency(orderData.discountAmount)}
                  </span>
                </div>
              ) : null}
              <div className="flex items-center justify-between">
                <span className="font-medium">实付金额</span>
                <span className="text-base font-semibold tabular">
                  {formatCurrency(orderData.payAmount)}
                </span>
              </div>
            </div>
          </section>

          <section className="ui-card p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold tracking-tight">履约进度</h2>
              {fulfillments.isFetching ? (
                <span className="text-[11px] text-muted-foreground">同步中…</span>
              ) : null}
            </div>
            {!showFulfillment ? (
              <div className="rounded-xl border border-dashed border-border/70 px-4 py-6 text-center">
                <p className="text-sm font-medium">
                  {pending ? "支付后开始履约" : "当前订单暂无履约记录"}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {pending
                    ? "完成支付后，花艺师会尽快接单，并在这里更新备花、配送与签收记录。"
                    : "已取消或无需履约的订单不会产生接单与配送记录。"}
                </p>
              </div>
            ) : fulfillments.isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : fulfillments.isError ? (
              <ErrorState
                compact
                title="履约轨迹暂时不可用"
                description={getErrorMessage(fulfillments.error)}
                onRetry={() => void fulfillments.refetch()}
              />
            ) : (
              <FulfillmentTimeline records={fulfillments.data ?? []} />
            )}
          </section>

          {typeof orderData.receiverLongitude === "number" &&
          typeof orderData.receiverLatitude === "number" ? (
            <section className="ui-card overflow-hidden">
              <div className="border-b border-border/60 px-5 py-4">
                <SectionHeader
                  icon={MapPin}
                  title="配送地图"
                  tone="primary"
                  action={
                    <span className="font-mono-ui text-[10px] text-muted-foreground">
                      {orderData.receiverLongitude.toFixed(6)},{" "}
                      {orderData.receiverLatitude.toFixed(6)}
                    </span>
                  }
                />
              </div>
              <div className="p-5">
                <DeliveryMap
                  height={360}
                  longitude={orderData.receiverLongitude}
                  latitude={orderData.receiverLatitude}
                  address={orderData.receiverAddress}
                  storeLongitude={orderData.storeLongitude}
                  storeLatitude={orderData.storeLatitude}
                  storeAddress={orderData.storeAddress}
                />
              </div>
            </section>
          ) : null}
        </div>

        <aside className="space-y-5">
          <section className="ui-card overflow-hidden">
            <div className="border-b border-border/60 px-5 py-4">
              <SectionHeader
                icon={Package}
                title="收货信息"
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
                <InfoCard icon={MapPin} label="发货门店">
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
                <InfoCard icon={UserRound} label="收货人">
                  {orderData.receiverName}
                </InfoCard>
                <InfoCard icon={Phone} label="联系电话">
                  <span className="tabular">{orderData.receiverPhone}</span>
                </InfoCard>
              </div>
              <InfoCard icon={MapPin} label="收货地址">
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
                    订单备注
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
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold tracking-tight">支付与订单</h2>
              <ShieldCheck className="h-4 w-4 text-muted-foreground" />
            </div>

            <div className="mt-4">
              <h3 className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                支付信息
              </h3>
              {paymentQuery.isLoading ? (
                <div className="mt-2 space-y-3">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              ) : paymentRecord ? (
                <dl className="mt-2 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">支付状态</dt>
                    <dd>
                      <PaymentStatusBadge
                        status={paymentRecord.status}
                        label={
                          dict.data?.paymentStatuses.find(
                            (item) => item.value === paymentRecord.status,
                          )?.label ?? paymentRecord.statusLabel
                        }
                      />
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="shrink-0 text-muted-foreground">支付单号</dt>
                    <dd className="font-mono-ui break-all text-right text-[11px]">
                      {paymentRecord.paymentNo}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-muted-foreground">支付渠道</dt>
                    <dd className="font-mono-ui">{paymentRecord.channel}</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-muted-foreground">支付金额</dt>
                    <dd className="font-semibold tabular">{formatCurrency(paymentRecord.amount)}</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-muted-foreground">支付时间</dt>
                    <dd>{paymentRecord.paidAt ? formatDateTime(paymentRecord.paidAt) : "—"}</dd>
                  </div>
                </dl>
              ) : (
                <div className="mt-2 rounded-lg border border-dashed border-border/70 px-3 py-4 text-center">
                  <p className="text-sm">尚未发起支付</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    创建支付记录后会显示支付单号与渠道。
                  </p>
                </div>
              )}
              {pending && paymentRecord?.status === "PENDING" ? (
                <Button
                  variant="outline"
                  className="mt-3 w-full"
                  onClick={() => setPaymentOpen(true)}
                >
                  继续完成支付
                </Button>
              ) : null}
            </div>

            <div className="mt-4 border-t border-border/60 pt-4">
              <h3 className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                订单信息
              </h3>
              <dl className="mt-2 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-3">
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
                  <dt className="text-muted-foreground">完成时间</dt>
                  <dd>{formatDateTime(orderData.completedAt)}</dd>
                </div>
              </dl>
              {orderData.discountAmount > 0 ? (
                <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
                  <span>优惠 · {orderData.couponName || "优惠券"}</span>
                  <span className="tabular text-success">
                    -{formatCurrency(orderData.discountAmount)}
                  </span>
                </div>
              ) : null}
              <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-sm">
                <span className="text-muted-foreground">实付金额</span>
                <span className="text-lg font-semibold tabular">
                  {formatCurrency(orderData.payAmount)}
                </span>
              </div>
              <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
                <Sparkles className="mt-0.5 h-3 w-3 shrink-0" />
                订单状态会实时更新，页面在待支付、待发货与配送中会自动刷新。
              </p>
            </div>
          </section>
        </aside>
      </div>

      <Dialog
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        title="确认模拟支付"
        description="演示环境固定使用 MOCK 渠道，不会产生真实扣款。"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setPaymentOpen(false)} disabled={paying}>
              稍后再付
            </Button>
            <Button onClick={confirmPayment} loading={paying} data-autofocus>
              确认支付
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="space-y-1 rounded-lg bg-muted/50 p-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">订单号</span>
              <span className="font-mono-ui text-xs">{orderData.orderNo}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">支付单号</span>
              <span className="font-mono-ui text-xs">{payment?.paymentNo ?? "—"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">支付渠道</span>
              <span className="font-mono-ui text-xs">{payment?.channel ?? "MOCK"}</span>
            </div>
            {orderData.paymentExpireAt ? (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">支付剩余</span>
                <PaymentCountdown
                  compact
                  expireAt={orderData.paymentExpireAt}
                  onExpire={handlePaymentExpired}
                />
              </div>
            ) : null}
            <div className="flex items-center justify-between border-t border-border/60 pt-2">
              <span className="text-muted-foreground">支付金额</span>
              <span className="font-semibold tabular">
                ¥{formatMoney(payment?.amount ?? orderData.payAmount)}
              </span>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            支付回调是幂等的；若订单已支付，重复操作不会重复扣款。
          </p>
        </div>
      </Dialog>

      <Dialog
        open={Boolean(actionDialog)}
        onOpenChange={(open) => {
          if (!open) closeActionDialog();
        }}
        title={
          actionDialog === "cancel"
            ? "取消订单？"
            : actionDialog === "quick-refund"
              ? "快速退款？"
              : "申请售后"
        }
        description={
          actionDialog === "cancel"
            ? "取消后库存会自动回补，操作不可撤销。仅待支付订单可取消。"
            : actionDialog === "quick-refund"
              ? `当前订单${QUICK_REFUND_NOTICE}`
              : "售后申请仅支持已完成的订单。请说明遇到的问题与期望处理方式。"
        }
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={closeActionDialog} disabled={submitting}>
              再想想
            </Button>
            <Button
              variant={actionDialog === "after-sale" ? "default" : "destructive"}
              onClick={submitAction}
              loading={submitting}
              disabled={actionDialog === "after-sale" && !reason.trim()}
            >
              {actionDialog === "cancel"
                ? "确认取消"
                : actionDialog === "quick-refund"
                  ? "确认快速退款"
                  : "提交申请"}
            </Button>
          </>
        }
      >
        {actionDialog === "quick-refund" ? (
          <div className="space-y-1.5 rounded-lg bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground">
            <p>退款成功后订单将变为「已退款」，实付款将退回。</p>
            <p>本单使用的优惠券会自动退回，可在有效期内继续使用。接单后不可快速退款。</p>
          </div>
        ) : (
          <div className="space-y-2">
            <Label htmlFor="detail-reason">
              {actionDialog === "cancel" ? "取消原因（选填）" : "售后原因 *"}
            </Label>
            <Textarea
              id="detail-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={255}
              placeholder={
                actionDialog === "cancel" ? "例如：临时改变计划" : "请说明具体问题与期望处理方式"
              }
              className="min-h-24"
              data-autofocus
            />
            <p className="text-right text-[11px] text-muted-foreground tabular">
              {reason.length}/255
            </p>
          </div>
        )}
      </Dialog>
      <CustomerServiceChat
        open={consultOpen}
        onOpenChange={setConsultOpen}
        context={consultContext}
      />
    </div>
  );
}
