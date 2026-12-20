import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  CreditCard,
  MapPin,
  MapPinned,
  Plus,
  Search,
  ShieldCheck,
  Store as StoreIcon,
  TicketPercent,
  Truck,
  X,
} from "lucide-react";
import {
  useAddressesQuery,
  useBusinessHoursQuery,
  useCartQuery,
  useMyCouponsQuery,
  useStoresQuery,
  useWrapColorsQuery,
} from "@/hooks/queries";
import { orderService, paymentService, productService } from "@/lib/services";
import { ApiError, getErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import {
  CHECKOUT_SESSION_KEYS,
  readCheckoutNumber,
  readCheckoutText,
  writeCheckoutValue,
} from "@/lib/checkout-session";
import { defaultDeliverySelection, deliveryWindowError, toDeliveryAt } from "@/lib/business-hours";
import { distanceKm, isExpressDelivery, nearestStoreId } from "@/lib/geo";
import { formatCurrency, formatDate, formatMoney } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { ERROR_CODES } from "@/lib/error-codes";
import { toast } from "@/stores/toast";
import type { AddressVO, CartItemVO, CustomerCouponVO, OrderVO, PaymentVO } from "@/types/api";
import { AddressDialog } from "@/components/domain/address-dialog";
import { DeliveryMap } from "@/components/domain/delivery-map";
import { DeliveryTimePicker } from "@/components/domain/delivery-time-picker";
import { GreetingCardEditor } from "@/components/domain/greeting-card-editor";
import { ProductImage } from "@/components/domain/product-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { CustomSelect } from "@/components/ui/custom-select";
import { Switch } from "@/components/ui/switch";

function parsePositiveIntParam(value: string | null): number | null {
  if (value == null || value === "") return null;
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function parseBuyNowQuantity(value: string | null): number | null {
  const parsed = parsePositiveIntParam(value);
  return parsed != null && parsed <= 99 ? parsed : null;
}

function couponEligibleCents(
  coupon: CustomerCouponVO,
  subtotalCents: number,
  productSubtotals: Map<number, number>,
) {
  if (coupon.scopeType === "ALL") return subtotalCents;
  return coupon.productIds.reduce(
    (total, productId) => total + (productSubtotals.get(productId) ?? 0),
    0,
  );
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const buyNowMode = searchParams.get("buyNow") === "1";
  const buyNowProductId = parsePositiveIntParam(searchParams.get("productId"));
  const buyNowQuantity = parseBuyNowQuantity(searchParams.get("quantity"));
  const rawBuyNowSpecId = searchParams.get("specId");
  const rawBuyNowWrapId = searchParams.get("wrapId");
  const buyNowSpecId = parsePositiveIntParam(rawBuyNowSpecId);
  const buyNowWrapId = parsePositiveIntParam(rawBuyNowWrapId);
  const buyNowParamsValid =
    buyNowMode &&
    buyNowProductId != null &&
    buyNowQuantity != null &&
    (rawBuyNowSpecId == null || rawBuyNowSpecId === "" || buyNowSpecId != null) &&
    (rawBuyNowWrapId == null || rawBuyNowWrapId === "" || buyNowWrapId != null);
  const backPath = buyNowMode
    ? buyNowProductId != null
      ? `/products/${buyNowProductId}`
      : "/products"
    : "/cart";
  const backActionLabel = buyNowMode
    ? buyNowProductId != null
      ? "返回商品详情"
      : "返回挑选花礼"
    : "返回购物车";
  const backBarLabel = buyNowMode
    ? buyNowProductId != null
      ? "返回商品详情修改"
      : "返回挑选花礼"
    : "返回购物车修改";
  const cart = useCartQuery(!buyNowMode);
  const buyNowProductQuery = useQuery({
    queryKey: queryKeys.product(buyNowProductId ?? 0),
    queryFn: () => productService.detail(buyNowProductId as number),
    enabled: buyNowParamsValid,
    staleTime: 60 * 1000,
    retry: false,
  });
  const wrapsQuery = useWrapColorsQuery(buyNowParamsValid && buyNowWrapId != null);
  const addresses = useAddressesQuery();
  const hoursQuery = useBusinessHoursQuery();
  const storesQuery = useStoresQuery();
  const couponsQuery = useMyCouponsQuery();
  const hours = useMemo(() => hoursQuery.data ?? [], [hoursQuery.data]);
  const stores = useMemo(() => storesQuery.data ?? [], [storesQuery.data]);
  const [storeId, setStoreId] = useState<number | null>(null);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(() =>
    readCheckoutNumber(CHECKOUT_SESSION_KEYS.addressId),
  );
  const [showAllStores, setShowAllStores] = useState(false);
  const [showAllAddresses, setShowAllAddresses] = useState(false);
  const [addressQuery, setAddressQuery] = useState("");
  const [addressDialogOpen, setAddressDialogOpen] = useState(false);
  const [remark, setRemark] = useState("");
  const [greeting, setGreeting] = useState(() =>
    readCheckoutText(CHECKOUT_SESSION_KEYS.greetingCard),
  );
  const [deliveryDate, setDeliveryDate] = useState("");
  const [deliveryTime, setDeliveryTime] = useState("");
  const [snapshot, setSnapshot] = useState<CartItemVO[] | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [payment, setPayment] = useState<PaymentVO | null>(null);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<OrderVO | null>(null);
  const [paymentError, setPaymentError] = useState("");
  const [selectedCouponId, setSelectedCouponId] = useState(() => {
    const stored = readCheckoutNumber(CHECKOUT_SESSION_KEYS.userCouponId);
    return stored ? String(stored) : "";
  });
  const paymentRef = useRef<PaymentVO | null>(null);
  const pendingAddressId = useRef<number | null>(null);
  const initialStoreApplied = useRef(false);
  const lastAddressId = useRef<number | null>(null);

  useEffect(() => {
    paymentRef.current = payment;
  }, [payment]);

  const initialItems = useMemo(() => {
    if (buyNowMode) return [];
    const raw = searchParams.get("items");
    const available = (cart.data ?? []).filter((item) => item.available);
    if (!raw) return available;
    const ids = raw
      .split(",")
      .map((value) => Number(value))
      .filter((value) => Number.isInteger(value) && value > 0);
    return available.filter((item) => ids.includes(item.id));
  }, [buyNowMode, cart.data, searchParams]);

  useEffect(() => {
    if (buyNowMode) return;
    if (!snapshot && initialItems.length > 0) setSnapshot(initialItems);
  }, [buyNowMode, initialItems, snapshot]);

  const buyNowProduct = buyNowProductQuery.data;
  const buyNowSpec = useMemo(() => {
    if (buyNowSpecId == null || !buyNowProduct) return null;
    return (
      (buyNowProduct.specs ?? []).find(
        (spec) => spec.id === buyNowSpecId && spec.enabled,
      ) ?? null
    );
  }, [buyNowProduct, buyNowSpecId]);
  const buyNowWrap = useMemo(() => {
    if (buyNowWrapId == null) return null;
    return (wrapsQuery.data ?? []).find(
      (wrap) => wrap.id === buyNowWrapId && wrap.enabled,
    ) ?? null;
  }, [buyNowWrapId, wrapsQuery.data]);
  const buyNowLoading =
    buyNowMode &&
    buyNowParamsValid &&
    (buyNowProductQuery.isLoading ||
      (buyNowWrapId != null && wrapsQuery.isLoading));
  const buyNowItem = useMemo<CartItemVO | null>(() => {
    if (
      !buyNowParamsValid ||
      !buyNowProduct ||
      buyNowQuantity == null ||
      (buyNowProductId != null && buyNowProduct.id !== buyNowProductId) ||
      (buyNowSpecId != null && !buyNowSpec) ||
      (buyNowWrapId != null && !buyNowWrap)
    ) {
      return null;
    }
    const unitPrice = buyNowSpec ? buyNowSpec.effectivePrice : buyNowProduct.price;
    return {
      id: 0,
      productId: buyNowProduct.id,
      productName: buyNowProduct.name,
      productImage: buyNowProduct.imageUrl,
      specId: buyNowSpec?.id ?? 0,
      specName: buyNowSpec?.name,
      wrapId: buyNowWrap?.id ?? 0,
      wrapName: buyNowWrap?.name,
      price: unitPrice,
      quantity: buyNowQuantity,
      subtotal: Number((unitPrice * buyNowQuantity).toFixed(2)),
      stock: buyNowProduct.stock,
      status: buyNowProduct.status,
      statusLabel: buyNowProduct.statusLabel,
      available:
        buyNowProduct.status === "ON_SALE" && buyNowProduct.stock >= buyNowQuantity,
    };
  }, [
    buyNowParamsValid,
    buyNowProduct,
    buyNowProductId,
    buyNowQuantity,
    buyNowSpec,
    buyNowSpecId,
    buyNowWrap,
    buyNowWrapId,
  ]);
  let buyNowInvalidReason: string | null = null;
  if (buyNowMode) {
    if (!buyNowParamsValid) {
      buyNowInvalidReason = "立即购买信息不完整，请返回商品详情重新选择。";
    } else if (buyNowProductQuery.isError) {
      buyNowInvalidReason = getErrorMessage(buyNowProductQuery.error);
    } else if (buyNowWrapId != null && wrapsQuery.isError) {
      buyNowInvalidReason = getErrorMessage(wrapsQuery.error);
    } else if (!buyNowLoading) {
      if (!buyNowItem) {
        if (buyNowSpecId != null && !buyNowSpec) {
          buyNowInvalidReason = "所选规格已失效，请返回商品详情重新选择。";
        } else if (buyNowWrapId != null && !buyNowWrap) {
          buyNowInvalidReason = "所选包装色系已失效，请返回商品详情重新选择。";
        } else {
          buyNowInvalidReason = "所选花礼已下架或库存信息已变化，请返回商品详情重新选择。";
        }
      } else if (!buyNowItem.available) {
        buyNowInvalidReason = "当前库存不足或商品已下架，请返回商品详情调整数量。";
      }
    }
  }

  const addressList = useMemo(() => addresses.data ?? [], [addresses.data]);
  const filteredAddressList = useMemo(() => {
    const query = addressQuery.trim().toLowerCase();
    if (!query) return addressList;
    return addressList.filter((address) =>
      [address.label, address.receiverName, address.receiverPhone, address.fullAddress].some(
        (value) => value?.toLowerCase().includes(query),
      ),
    );
  }, [addressList, addressQuery]);
  const selectedAddress =
    addressList.find((address) => address.id === selectedAddressId) ?? null;

  useEffect(() => {
    if (addresses.isLoading) return;
    if (pendingAddressId.current != null) {
      if (addressList.some((address) => address.id === pendingAddressId.current)) {
        setSelectedAddressId(pendingAddressId.current);
        pendingAddressId.current = null;
      }
      return;
    }
    if (addressList.length === 0) {
      setSelectedAddressId(null);
      return;
    }
    if (selectedAddressId && addressList.some((address) => address.id === selectedAddressId)) {
      return;
    }
    const fallback = addressList.find((address) => address.isDefault) ?? addressList[0];
    setSelectedAddressId(fallback.id);
  }, [addressList, addresses.isLoading, selectedAddressId]);

  useEffect(() => {
    if (addresses.isLoading) return;
    if (stores.length === 0) {
      setStoreId(null);
      return;
    }

    const addressKey = selectedAddress?.id ?? null;
    const nearestId = nearestStoreId(
      stores,
      selectedAddress?.longitude,
      selectedAddress?.latitude,
    );
    const storedId = readCheckoutNumber(CHECKOUT_SESSION_KEYS.storeId);
    const storedValid = storedId != null && stores.some((store) => store.id === storedId);

    if (!initialStoreApplied.current) {
      const initialId = storedValid ? storedId : (nearestId ?? stores[0].id);
      setStoreId(initialId);
      initialStoreApplied.current = true;
      lastAddressId.current = addressKey;
      return;
    }

    if (lastAddressId.current !== addressKey) {
      lastAddressId.current = addressKey;
      if (nearestId != null) {
        setStoreId(nearestId);
        return;
      }
    }

    setStoreId((current) => {
      if (current && stores.some((store) => store.id === current)) return current;
      if (storedValid) return storedId;
      return nearestId ?? stores[0].id;
    });
  }, [addresses.isLoading, stores, selectedAddress]);

  useEffect(() => {
    if (!storeId) return;
    writeCheckoutValue(CHECKOUT_SESSION_KEYS.storeId, storeId);
  }, [storeId]);

  useEffect(() => {
    if (addresses.isLoading) return;
    writeCheckoutValue(CHECKOUT_SESSION_KEYS.addressId, selectedAddressId);
  }, [addresses.isLoading, selectedAddressId]);

  const items = useMemo<CartItemVO[]>(
    () => (buyNowMode ? (buyNowItem ? [buyNowItem] : []) : (snapshot ?? initialItems)),
    [buyNowItem, buyNowMode, initialItems, snapshot],
  );
  const selectedStore = stores.find((store) => store.id === storeId) ?? null;
  const deliveryDistance =
    selectedStore &&
    selectedAddress &&
    typeof selectedAddress.longitude === "number" &&
    typeof selectedAddress.latitude === "number"
      ? distanceKm(
          selectedStore.longitude,
          selectedStore.latitude,
          selectedAddress.longitude,
          selectedAddress.latitude,
        )
      : null;
  const isExpress = isExpressDelivery(
    selectedStore?.longitude,
    selectedStore?.latitude,
    selectedStore?.deliveryRadiusKm,
    selectedAddress?.longitude,
    selectedAddress?.latitude,
  );
  const deliveryError =
    !isExpress && deliveryDate && deliveryTime
      ? deliveryWindowError(deliveryDate, deliveryTime, hours)
      : null;

  useEffect(() => {
    if (hours.length === 0) return;
    const stored = readCheckoutText(CHECKOUT_SESSION_KEYS.deliveryAt);
    if (stored) {
      const [date, time] = stored.split("T");
      if (date && time && !deliveryWindowError(date, time.slice(0, 5), hours)) {
        setDeliveryDate(date);
        setDeliveryTime(time.slice(0, 5));
        return;
      }
    }
    const fallback = defaultDeliverySelection(hours);
    setDeliveryDate(fallback.date);
    setDeliveryTime(fallback.time);
  }, [hours]);

  useEffect(() => {
    writeCheckoutValue(CHECKOUT_SESSION_KEYS.greetingCard, greeting.trim() || null);
  }, [greeting]);

  const productSubtotals = useMemo(() => {
    const map = new Map<number, number>();
    items.forEach((item) => {
      map.set(item.productId, (map.get(item.productId) ?? 0) + Math.round(item.subtotal * 100));
    });
    return map;
  }, [items]);
  const subtotalCents = items.reduce(
    (total, item) => total + Math.round(item.subtotal * 100),
    0,
  );
  const coupons = useMemo(() => couponsQuery.data ?? [], [couponsQuery.data]);
  const couponOptions = useMemo(
    () =>
      coupons.map((coupon) => {
        const eligible = couponEligibleCents(coupon, subtotalCents, productSubtotals);
        const threshold = Math.round(coupon.thresholdAmount * 100);
        const rule =
          threshold > 0
            ? `满${formatCurrency(coupon.thresholdAmount)}减${formatCurrency(coupon.discountAmount)}`
            : `无门槛减${formatCurrency(coupon.discountAmount)}`;
        const scope =
          coupon.scopeType === "PRODUCT"
            ? `仅限：${coupon.productNames.join("、") || "指定商品"}`
            : "全场通用";
        const validity = coupon.validTo
          ? `有效期至 ${formatDate(coupon.validTo)}`
          : "长期有效";
        const unavailable =
          eligible < threshold
            ? eligible <= 0 && coupon.scopeType === "PRODUCT"
              ? "本单商品不适用"
              : `还差${formatCurrency(Math.max(0, threshold - eligible) / 100)}可用`
            : null;
        return {
          value: String(coupon.id),
          label: `${coupon.name} · ${rule}`,
          description: [scope, validity, unavailable].filter(Boolean).join(" · "),
          disabled: eligible < threshold,
        };
      }),
    [coupons, productSubtotals, subtotalCents],
  );
  const selectedCoupon =
    coupons.find((coupon) => String(coupon.id) === selectedCouponId) ?? null;
  const selectedEligibleCents = selectedCoupon
    ? couponEligibleCents(selectedCoupon, subtotalCents, productSubtotals)
    : 0;
  const discountCents = selectedCoupon
    ? Math.min(Math.round(selectedCoupon.discountAmount * 100), selectedEligibleCents)
    : 0;
  const totalCents = Math.max(0, subtotalCents - discountCents);

  useEffect(() => {
    if (!selectedCouponId || couponsQuery.isLoading) return;
    const coupon = coupons.find((item) => String(item.id) === selectedCouponId);
    if (
      !coupon ||
      couponEligibleCents(coupon, subtotalCents, productSubtotals) <
        Math.round(coupon.thresholdAmount * 100)
    ) {
      setSelectedCouponId("");
    }
  }, [coupons, couponsQuery.isLoading, productSubtotals, selectedCouponId, subtotalCents]);

  useEffect(() => {
    if (couponsQuery.isLoading) return;
    writeCheckoutValue(CHECKOUT_SESSION_KEYS.userCouponId, selectedCouponId || null);
  }, [couponsQuery.isLoading, selectedCouponId]);

  const invalidateAfterOrder = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.cart });
    void queryClient.invalidateQueries({ queryKey: queryKeys.myCoupons });
    void queryClient.invalidateQueries({ queryKey: queryKeys.ordersRoot });
    void queryClient.invalidateQueries({ queryKey: queryKeys.orderRoot });
    void queryClient.invalidateQueries({ queryKey: queryKeys.productsRoot });
    void queryClient.invalidateQueries({ queryKey: queryKeys.productRoot });
    void queryClient.invalidateQueries({ queryKey: queryKeys.hotProducts });
    void queryClient.invalidateQueries({ queryKey: queryKeys.staffRoot });
    void queryClient.invalidateQueries({ queryKey: queryKeys.adminRoot });
  };

  const handleCreateOrder = async () => {
    if (createdOrder) {
      navigate(`/orders/${createdOrder.id}`);
      return;
    }
    if (items.length === 0) {
      toast.error(
        "没有可结算的花礼",
        buyNowMode ? "请返回商品详情重新选择。" : "请回到购物车重新选择。",
      );
      return;
    }
    if (!selectedAddress) {
      toast.error("请选择收货地址", "可以新增地址或到地址簿管理常用地址。");
      return;
    }
    if (storesQuery.isLoading) {
      toast.error("门店加载中", "请稍候再提交订单。");
      return;
    }
    if (!selectedStore) {
      toast.error("暂无可用的配送门店", "请联系商家启用门店后再下单。");
      return;
    }
    if (!isExpress && (!deliveryDate || !deliveryTime)) {
      toast.error("请选择送达时间", "花艺师需要提前 1 小时备花。");
      return;
    }
    if (!isExpress && deliveryError) {
      toast.error("送达时间不可用", deliveryError);
      return;
    }
    setSubmitting(true);
    setPaymentError("");
    let order: OrderVO | null = null;
    const buyNowPayload =
      buyNowMode && items[0]
        ? {
            buyNow: {
              productId: items[0].productId,
              quantity: items[0].quantity,
              ...(items[0].specId ? { specId: items[0].specId } : {}),
              ...(items[0].wrapId ? { wrapId: items[0].wrapId } : {}),
            },
          }
        : { cartItemIds: items.map((item) => item.id) };
    try {
      order = await orderService.create({
        ...buyNowPayload,
        addressId: selectedAddress.id,
        storeId: selectedStore.id,
        userCouponId: selectedCoupon?.id,
        receiverName: selectedAddress.receiverName,
        receiverPhone: selectedAddress.receiverPhone,
        receiverAddress: selectedAddress.fullAddress,
        receiverLongitude: selectedAddress.longitude,
        receiverLatitude: selectedAddress.latitude,
        greetingCard: greeting.trim() || undefined,
        deliveryAt: isExpress ? undefined : toDeliveryAt(deliveryDate, deliveryTime),
        remark: remark.trim() || undefined,
      });
      setCreatedOrder(order);
      writeCheckoutValue(CHECKOUT_SESSION_KEYS.greetingCard, null);
      writeCheckoutValue(CHECKOUT_SESSION_KEYS.deliveryAt, null);
      writeCheckoutValue(CHECKOUT_SESSION_KEYS.userCouponId, null);
      invalidateAfterOrder();
      try {
        const paymentRecord = await paymentService.create(order.id);
        setPayment(paymentRecord);
        setPaymentOpen(true);
      } catch (error) {
        setPaymentError(getErrorMessage(error));
        toast.error("订单已创建，但支付未发起", "可以在订单详情中重试支付。");
      }
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === ERROR_CODES.ADDRESS_NOT_FOUND) {
          toast.error("收货地址已失效", "请重新选择地址");
          void queryClient.invalidateQueries({ queryKey: queryKeys.addresses });
        } else if (error.code === ERROR_CODES.STORE_DISABLED || error.code === ERROR_CODES.STORE_UNAVAILABLE) {
          toast.error("暂无可用的配送门店", "请刷新门店列表后重试。");
          void queryClient.invalidateQueries({ queryKey: queryKeys.stores });
        } else if (buyNowMode) {
          if (
            error.code === ERROR_CODES.PRODUCT_NOT_FOUND
            || error.code === ERROR_CODES.PRODUCT_OFF_SHELF
            || error.code === ERROR_CODES.STOCK_INSUFFICIENT
            || error.code === ERROR_CODES.BAD_REQUEST
          ) {
            const title =
              error.code === ERROR_CODES.PRODUCT_NOT_FOUND
                ? "花礼不存在"
                : error.code === ERROR_CODES.PRODUCT_OFF_SHELF
                  ? "花礼已下架"
                  : error.code === ERROR_CODES.STOCK_INSUFFICIENT
                    ? "库存不足"
                    : "下单信息已变化";
            toast.error(title, getErrorMessage(error, "下单信息已变化，请返回后重试。"));
            navigate(backPath);
          } else {
            toast.error("下单失败", getErrorMessage(error, "下单失败，请稍后重试。"));
          }
        } else if (error.code === ERROR_CODES.CART_EMPTY) {
          toast.error("购物车为空", "请返回购物车重新选择花礼");
          navigate("/cart");
        } else if (error.code === ERROR_CODES.PRODUCT_OFF_SHELF) {
          toast.error("花礼已下架", "请返回购物车，调整后重新下单");
          navigate("/cart");
        } else if (error.code === ERROR_CODES.STOCK_INSUFFICIENT) {
          toast.error("库存不足", getErrorMessage(error, "库存不足，请调整数量后重试。"));
          navigate("/cart");
        } else if (error.code === ERROR_CODES.CART_ITEM_NOT_FOUND) {
          toast.error("购物车已变化", "已刷新购物车，请重新确认。");
          void queryClient.invalidateQueries({ queryKey: queryKeys.cart });
        } else {
          toast.error("下单失败", getErrorMessage(error, "下单失败，请稍后重试。"));
        }
      } else {
        toast.error("下单失败", getErrorMessage(error, "下单失败，请稍后重试。"));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPayment = async () => {
    if (!payment) return;
    setPaying(true);
    try {
      await paymentService.mockCallback(payment.paymentNo);
      toast.success("支付完成", "花艺师马上开始准备。");
      setPaymentOpen(false);
      invalidateAfterOrder();
      if (createdOrder) {
        navigate(`/orders/${createdOrder.id}?paid=1`, { replace: true });
      }
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === ERROR_CODES.PAYMENT_DUPLICATE) {
          toast.info("订单已支付", "请勿重复支付，正在前往订单详情。");
          setPaymentOpen(false);
          if (createdOrder) navigate(`/orders/${createdOrder.id}`, { replace: true });
        } else if (error.code === ERROR_CODES.ORDER_STATE_INVALID) {
          toast.error("订单状态不允许支付", "正在刷新订单状态。");
          setPaymentOpen(false);
          if (createdOrder) navigate(`/orders/${createdOrder.id}`, { replace: true });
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

  const closePayment = () => {
    setPaymentOpen(false);
    if (createdOrder) {
      navigate(`/orders/${createdOrder.id}`, { replace: true });
    }
  };

  if (buyNowLoading || (!buyNowMode && cart.isLoading)) {
    return (
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Skeleton className="h-64 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    );
  }

  if (buyNowMode && buyNowInvalidReason) {
    return (
      <EmptyState
        title={buyNowParamsValid ? "暂时无法立即购买" : "立即购买信息不完整"}
        description={buyNowInvalidReason}
        action={
          <Button onClick={() => navigate(backPath)}>
            <ArrowLeft className="h-4 w-4" />
            {backActionLabel}
          </Button>
        }
      />
    );
  }

  if (!buyNowMode && cart.isError) {
    return (
      <ErrorState
        description={getErrorMessage(cart.error)}
        onRetry={() => void cart.refetch()}
      />
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        title="没有可结算的花礼"
        description={
          buyNowMode
            ? "所选花礼可能已下架或库存不足，请返回商品详情重新选择。"
            : "所选花礼可能已下架或库存不足，请回到购物车重新选择。"
        }
        action={
          <Button onClick={() => navigate(backPath)}>
            <ArrowLeft className="h-4 w-4" />
            {backActionLabel}
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={() => navigate(backPath)}>
          <ArrowLeft className="h-3.5 w-3.5" />
          {backBarLabel}
        </Button>
        <Badge variant="secondary">
          <ShieldCheck className="h-3 w-3" />
          模拟支付 · 渠道 MOCK
        </Badge>
      </div>

      {paymentError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/30 bg-warning/[0.06] px-4 py-3">
          <div className="flex min-w-0 items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <div>
              <p className="text-sm font-medium">订单已创建，但支付发起失败</p>
              <p className="text-xs text-muted-foreground">{paymentError}</p>
            </div>
          </div>
          {createdOrder ? (
            <Button size="sm" variant="outline" onClick={() => navigate(`/orders/${createdOrder.id}`)}>
              去订单详情重试支付
            </Button>
          ) : null}
        </div>
      ) : null}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void handleCreateOrder();
        }}
        noValidate
      >
        <div className="grid items-start gap-5 lg:grid-cols-[1fr_340px]">
          <div className="space-y-5">
            <section className="ui-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold tracking-tight">收货信息</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    搜索并选择送达地址，地图选点会随订单同步给履约工作台。
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" asChild>
                    <Link to="/addresses">
                      <MapPinned className="h-3.5 w-3.5" />
                      管理地址
                    </Link>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setAddressDialogOpen(true)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    新增地址
                  </Button>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-border/60 bg-muted/20 px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <StoreIcon className="h-4 w-4 text-primary" />
                  <span className="text-xs font-medium">配送门店</span>
                  {stores.length > 0 ? (
                    <CustomSelect
                      id="checkout-store"
                      value={storeId ? String(storeId) : ""}
                      onChange={(next) => setStoreId(next ? Number(next) : null)}
                      options={stores.map((store) => ({
                        value: String(store.id),
                        label: `${store.name} · ${store.district || store.city || store.fullAddress || ""}`,
                      }))}
                      placeholder="选择配送门店"
                      placeholderSelectable={false}
                      className="h-8 w-full text-xs sm:w-64"
                    />
                  ) : (
                    <span className="text-xs text-destructive">
                      暂无可用的配送门店，无法提交订单，请联系商家启用门店。
                    </span>
                  )}
                  {deliveryDistance != null ? (
                    <Badge variant={isExpress ? "secondary" : "default"} className="sm:ml-auto">
                      {isExpress ? "快递发货" : "同城配送"} · 约 {deliveryDistance.toFixed(1)} km
                    </Badge>
                  ) : null}
                </div>
                {selectedStore ? (
                  <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <MapPin className="h-3 w-3 shrink-0" />
                    {selectedStore.fullAddress || selectedStore.detailAddress}
                    {selectedStore.phone ? ` · ${selectedStore.phone}` : ""}
                  </p>
                ) : null}
              </div>

              {addresses.isLoading ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Skeleton className="h-32 rounded-xl" />
                  <Skeleton className="h-32 rounded-xl" />
                </div>
              ) : addresses.isError ? (
                <div className="mt-4">
                  <ErrorState
                    compact
                    title="地址簿暂时不可用"
                    description={getErrorMessage(addresses.error)}
                    onRetry={() => void addresses.refetch()}
                  />
                </div>
              ) : addressList.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-border/70 px-4 py-8 text-center">
                  <MapPinned className="mx-auto h-7 w-7 text-muted-foreground opacity-50" />
                  <p className="mt-2 text-sm font-medium">还没有收货地址</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    新增一个常用地址后即可提交订单。
                  </p>
                  <Button
                    className="mt-3"
                    size="sm"
                    onClick={() => setAddressDialogOpen(true)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    新增收货地址
                  </Button>
                </div>
              ) : (
                <>
                  <div className="mt-4 flex items-center gap-2">
                    <div className="relative min-w-0 flex-1">
                      <Search
                        className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                        aria-hidden
                      />
                      <Input
                        id="checkout-address-search"
                        value={addressQuery}
                        onChange={(event) => setAddressQuery(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") event.preventDefault();
                          if (event.key === "Escape") setAddressQuery("");
                        }}
                        placeholder="搜索收货人、电话或地址"
                        aria-label="搜索收货地址"
                        autoComplete="off"
                        className="h-9 pr-9 pl-9 text-sm"
                      />
                      {addressQuery ? (
                        <button
                          type="button"
                          onClick={() => setAddressQuery("")}
                          aria-label="清空地址搜索"
                          className="absolute top-1/2 right-2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                    <span className="shrink-0 text-[11px] text-muted-foreground tabular">
                      {filteredAddressList.length}/{addressList.length}
                    </span>
                  </div>

                  {filteredAddressList.length === 0 ? (
                    <div className="mt-3 rounded-xl border border-dashed border-border/70 px-4 py-6 text-center">
                      <p className="text-sm font-medium">没有匹配的收货地址</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        换个关键词试试，或清空搜索查看全部地址。
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="mt-3"
                        onClick={() => setAddressQuery("")}
                      >
                        清空搜索
                      </Button>
                    </div>
                  ) : (
                    <div className="-mx-1.5 mt-1.5 max-h-[18rem] overflow-y-auto overscroll-contain px-1.5 pt-1.5 pb-1.5">
                      <div className="grid gap-3 sm:grid-cols-2">
                        {filteredAddressList.map((address) => (
                          <AddressOptionCard
                            key={address.id}
                            address={address}
                            selected={address.id === selectedAddressId}
                            onSelect={() => setSelectedAddressId(address.id)}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {selectedAddress ? (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5" />
                  <span className="break-all">{selectedAddress.fullAddress}</span>
                  {typeof selectedAddress.longitude === "number" &&
                  typeof selectedAddress.latitude === "number" ? (
                    <Badge variant="secondary" className="ml-auto">
                      已标注地图
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="ml-auto">
                      未标注地图
                    </Badge>
                  )}
                </div>
              ) : null}

              {selectedAddress &&
              selectedStore &&
              typeof selectedAddress.longitude === "number" &&
              typeof selectedAddress.latitude === "number" ? (
                <div className="mt-3 space-y-2">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-xs font-medium">显示全部门店</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          点击地图中的门店标记切换配送门店
                        </p>
                      </div>
                      <Switch
                        id="checkout-show-all-stores"
                        checked={showAllStores}
                        onCheckedChange={setShowAllStores}
                        label="显示全部门店"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-xs font-medium">显示全部收货地址</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          点击地图中的地址标记切换收货地址
                        </p>
                      </div>
                      <Switch
                        id="checkout-show-all-addresses"
                        checked={showAllAddresses}
                        onCheckedChange={setShowAllAddresses}
                        label="显示全部收货地址"
                      />
                    </div>
                  </div>
                  <DeliveryMap
                    height={220}
                    longitude={selectedAddress.longitude}
                    latitude={selectedAddress.latitude}
                    address={selectedAddress.fullAddress}
                    storeLongitude={selectedStore.longitude}
                    storeLatitude={selectedStore.latitude}
                    storeAddress={selectedStore.fullAddress || selectedStore.detailAddress}
                    stores={showAllStores ? stores : undefined}
                    addresses={showAllAddresses ? addressList : undefined}
                    selectedStoreId={storeId ?? undefined}
                    selectedAddressId={selectedAddressId ?? undefined}
                    onSelectStore={(id) => setStoreId(id)}
                    onSelectAddress={(id) => {
                      setSelectedAddressId(id);
                      setAddressQuery("");
                    }}
                  />
                </div>
              ) : null}

              <div className="mt-5 space-y-4 border-t border-border/60 pt-4">
                {isExpress ? (
                  <div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/10 px-3 py-2.5 text-xs text-muted-foreground">
                    <Truck className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                    <p>
                      收货地址距门店约 {deliveryDistance?.toFixed(1)} km，超出
                      {selectedStore?.deliveryRadiusKm} km 同城配送范围，将改为快递发货，无需选择送达时间。
                    </p>
                  </div>
                ) : (
                  <>
                    <DeliveryTimePicker
                      value={{ date: deliveryDate, time: deliveryTime }}
                      hours={hours}
                      onChange={(next) => {
                        setDeliveryDate(next.date);
                        setDeliveryTime(next.time);
                      }}
                    />
                    {deliveryError ? (
                      <p className="text-[11px] text-destructive">{deliveryError}</p>
                    ) : deliveryDate && deliveryTime ? (
                      <p className="text-[11px] text-muted-foreground">
                        已选 {deliveryDate} {deliveryTime}，花艺师会提前完成打包。
                      </p>
                    ) : null}
                  </>
                )}
                <div className="rounded-2xl border border-border/60 bg-card p-3.5">
                  <GreetingCardEditor value={greeting} onChange={setGreeting} compact />
                </div>
              </div>

              <div className="mt-4 space-y-1.5">
                <Label htmlFor="remark">订单备注</Label>
                <Textarea
                  id="remark"
                  value={remark}
                  onChange={(event) => setRemark(event.target.value)}
                  maxLength={255}
                  placeholder="选填，例如送达前电话联系"
                  className="min-h-16"
                />
                <p className="text-right text-[11px] text-muted-foreground tabular">
                  {remark.length}/255
                </p>
              </div>
            </section>

            <section className="ui-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-border/60 px-5 py-3.5">
                <h2 className="text-base font-semibold tracking-tight">花礼清单</h2>
                <span className="text-xs text-muted-foreground">共 {items.length} 种花礼</span>
              </div>
              <ul className="max-h-[22rem] divide-y divide-border/60 overflow-y-auto overscroll-contain">
                {items.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 px-5 py-3.5">
                    <ProductImage
                      src={item.productImage}
                      alt={item.productName}
                      seed={item.productName}
                      className="h-14 w-12 shrink-0 rounded-md"
                      iconClassName="h-5 w-5"
                    />
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/products/${item.productId}`}
                        className="line-clamp-1 text-sm font-medium hover:text-primary"
                      >
                        {item.productName}
                      </Link>
                      <p className="mt-0.5 text-xs text-muted-foreground tabular">
                        {formatCurrency(item.price)} × {item.quantity}
                      </p>
                    </div>
                    <span className="text-sm font-medium tabular">
                      {formatCurrency(item.subtotal)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <aside className="ui-card sticky top-20 p-5">
            <h2 className="text-base font-semibold tracking-tight">金额摘要</h2>
            <div className="mt-4 rounded-xl border border-border/60 bg-muted/20 p-3">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-medium">
                  <TicketPercent className="h-3.5 w-3.5 text-primary" />
                  优惠券
                </span>
                <span className="text-muted-foreground">{coupons.length} 张可用</span>
              </div>
              {couponsQuery.isLoading ? (
                <Skeleton className="h-9 w-full" />
              ) : coupons.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  暂无可用优惠券，完成订单后店员可能为你发放。
                </p>
              ) : (
                <CustomSelect
                  className="w-full justify-between"
                  options={couponOptions}
                  value={selectedCouponId}
                  onChange={setSelectedCouponId}
                  placeholder="不使用优惠券"
                  panelMaxHeight={360}
                  disabled={Boolean(createdOrder)}
                />
              )}
              {selectedCoupon ? (
                <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                  {selectedCoupon.scopeType === "PRODUCT"
                    ? `仅限：${selectedCoupon.productNames.join("、") || "指定商品"}`
                    : "全场通用"}
                  {selectedCoupon.validTo
                    ? ` · ${formatDate(selectedCoupon.validTo)} 前有效`
                    : ""}
                </p>
              ) : null}
            </div>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">商品小计</dt>
                <dd className="tabular">{formatCurrency(subtotalCents / 100)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">商品件数</dt>
                <dd className="tabular">
                  {items.reduce((total, item) => total + item.quantity, 0)} 件
                </dd>
              </div>
              {discountCents > 0 ? (
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">{selectedCoupon?.name ?? "优惠券"}</dt>
                  <dd className="tabular text-success">
                    -{formatCurrency(discountCents / 100)}
                  </dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between border-t border-border/60 pt-2.5">
                <dt className="font-medium">预计合计</dt>
                <dd className="text-lg font-semibold tabular">
                  {formatCurrency(totalCents / 100)}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
              优惠券使用条件会在下单时再次核对，最终金额以订单结果为准。
            </p>
            <Button
              type="submit"
              className="mt-4 w-full"
              loading={submitting}
              disabled={
                Boolean(createdOrder) ||
                !selectedAddress ||
                !selectedStore ||
                addresses.isLoading ||
                storesQuery.isLoading
              }
            >
              <CreditCard className="h-4 w-4" />
              {createdOrder ? "订单已创建" : "提交订单并支付"}
            </Button>
            {!storesQuery.isLoading && !selectedStore ? (
              <p className="mt-2 text-center text-[11px] text-destructive">
                暂无可用的配送门店，请联系商家启用门店后再下单。
              </p>
            ) : null}
            {!selectedAddress && !addresses.isLoading ? (
              <p className="mt-2 text-center text-[11px] text-warning">
                请先选择或新增收货地址。
              </p>
            ) : null}
            {createdOrder ? (
              <Button
                type="button"
                variant="outline"
                className="mt-2 w-full"
                onClick={() => navigate(`/orders/${createdOrder.id}`)}
              >
                查看已创建的订单
              </Button>
            ) : null}
            <p className="mt-2 text-center text-[11px] text-muted-foreground">
              提交后会先创建订单，再发起模拟支付。
            </p>
          </aside>
        </div>
      </form>

      <AddressDialog
        open={addressDialogOpen}
        onOpenChange={setAddressDialogOpen}
        onSaved={(saved) => {
          pendingAddressId.current = saved.id;
          setSelectedAddressId(saved.id);
          setAddressQuery("");
        }}
      />

      <Dialog
        open={paymentOpen}
        onOpenChange={(open) => {
          if (!open) closePayment();
        }}
        title="确认模拟支付"
        description="当前为演示环境，支付渠道固定为 MOCK，不会产生真实扣款。"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={closePayment} disabled={paying}>
              稍后支付
            </Button>
            <Button onClick={handleConfirmPayment} loading={paying} data-autofocus>
              确认支付
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="space-y-1 rounded-lg bg-muted/50 p-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">订单号</span>
              <span className="font-mono-ui text-xs">{createdOrder?.orderNo ?? "—"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">支付单号</span>
              <span className="font-mono-ui text-xs">{payment?.paymentNo ?? "—"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">支付渠道</span>
              <span className="font-mono-ui text-xs">{payment?.channel ?? "MOCK"}</span>
            </div>
            <div className="flex items-center justify-between border-t border-border/60 pt-2">
              <span className="text-muted-foreground">支付金额</span>
              <span className="font-semibold tabular">
                ¥{formatMoney(payment?.amount ?? totalCents / 100)}
              </span>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            关闭弹窗后订单会保留为「待支付」，可以稍后在订单详情中重新发起支付。
          </p>
        </div>
      </Dialog>
    </div>
  );
}

interface AddressOptionCardProps {
  address: AddressVO;
  selected: boolean;
  onSelect: () => void;
}

function AddressOptionCard({ address, selected, onSelect }: AddressOptionCardProps) {
  const hasCoordinate =
    typeof address.longitude === "number" && typeof address.latitude === "number";
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "rounded-xl border p-3.5 text-left transition-[border-color,background-color,box-shadow]",
        selected
          ? "border-primary bg-primary/[0.06] ring-2 ring-primary/20"
          : "border-border hover:border-primary/40 hover:bg-muted/30",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="secondary">{address.label || "家"}</Badge>
          {address.isDefault ? <Badge>默认</Badge> : null}
        </div>
        <span
          className={cn(
            "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
            selected ? "border-primary bg-primary" : "border-border",
          )}
          aria-hidden
        >
          {selected ? <span className="h-1.5 w-1.5 rounded-full bg-primary-solid-foreground" /> : null}
        </span>
      </div>
      <p className="mt-2 text-sm font-medium">
        {address.receiverName}
        <span className="ml-2 text-[11px] font-normal text-muted-foreground tabular">
          {address.receiverPhone}
        </span>
      </p>
      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
        {address.fullAddress}
      </p>
      <p className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
        <MapPin className="h-3 w-3" />
        {hasCoordinate ? "已标注配送地图" : "未标注地图坐标"}
      </p>
    </button>
  );
}
