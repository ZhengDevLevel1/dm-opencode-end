package com.flower.mall.module.order.service;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.flower.mall.common.api.PageResult;
import com.flower.mall.common.enums.DeliveryType;
import com.flower.mall.common.enums.InventoryChangeType;
import com.flower.mall.common.enums.OrderStatus;
import com.flower.mall.common.enums.PaymentStatus;
import com.flower.mall.common.enums.ProductStatus;
import com.flower.mall.common.enums.UserRole;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.common.util.GeoUtils;
import com.flower.mall.common.util.OrderNoGenerator;
import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.module.address.dto.AddressVO;
import com.flower.mall.module.address.service.AddressService;
import com.flower.mall.module.cart.entity.CartItem;
import com.flower.mall.module.cart.service.CartService;
import com.flower.mall.module.catalog.entity.FlowerMaterial;
import com.flower.mall.module.catalog.entity.WrapColor;
import com.flower.mall.module.catalog.mapper.FlowerMaterialMapper;
import com.flower.mall.module.catalog.mapper.WrapColorMapper;
import com.flower.mall.module.catalog.service.BusinessHourService;
import com.flower.mall.module.coupon.service.CouponService;
import com.flower.mall.module.inventory.service.InventoryService;
import com.flower.mall.module.order.dto.AfterSaleHandleRequest;
import com.flower.mall.module.order.dto.BuyNowItemRequest;
import com.flower.mall.module.order.dto.CreateOrderRequest;
import com.flower.mall.module.order.dto.OrderVO;
import com.flower.mall.module.order.entity.Order;
import com.flower.mall.module.order.entity.OrderItem;
import com.flower.mall.module.order.mapper.OrderItemMapper;
import com.flower.mall.module.order.mapper.OrderMapper;
import com.flower.mall.module.payment.entity.PaymentRecord;
import com.flower.mall.module.payment.mapper.PaymentRecordMapper;
import com.flower.mall.module.product.entity.Product;
import com.flower.mall.module.product.entity.ProductFlowerMaterial;
import com.flower.mall.module.product.entity.ProductSpec;
import com.flower.mall.module.product.entity.ProductSpecFlower;
import com.flower.mall.module.product.mapper.ProductFlowerMaterialMapper;
import com.flower.mall.module.product.mapper.ProductMapper;
import com.flower.mall.module.product.mapper.ProductSpecFlowerMapper;
import com.flower.mall.module.product.mapper.ProductSpecMapper;
import com.flower.mall.module.recommendation.service.RecommendationCatalogCache;
import com.flower.mall.module.recommendation.service.UserBehaviorService;
import com.flower.mall.module.store.entity.Store;
import com.flower.mall.module.store.service.StoreService;
import com.flower.mall.module.user.entity.User;
import com.flower.mall.module.user.mapper.UserMapper;
import com.flower.mall.security.AuthUser;
import com.flower.mall.support.CacheKeys;
import com.flower.mall.support.CacheService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class OrderService {

    public static final String PAYMENT_EXPIRED_CANCEL_REASON = "支付超时，系统自动取消";

    private final OrderMapper orderMapper;
    private final OrderItemMapper orderItemMapper;
    private final CartService cartService;
    private final ProductMapper productMapper;
    private final InventoryService inventoryService;
    private final PaymentRecordMapper paymentRecordMapper;
    private final UserMapper userMapper;
    private final CacheService cacheService;
    private final RecommendationCatalogCache catalogCache;
    private final UserBehaviorService userBehaviorService;
    private final AddressService addressService;
    private final ProductSpecMapper productSpecMapper;
    private final ProductSpecFlowerMapper productSpecFlowerMapper;
    private final ProductFlowerMaterialMapper productFlowerMaterialMapper;
    private final FlowerMaterialMapper flowerMaterialMapper;
    private final WrapColorMapper wrapColorMapper;
    private final BusinessHourService businessHourService;
    private final StoreService storeService;
    private final OrderSettingService orderSettingService;
    private final CouponService couponService;

    @Transactional
    public OrderVO create(CreateOrderRequest request) {
        Long userId = SecurityUtils.currentUserId();
        boolean buyNow = request.getBuyNow() != null;
        if (buyNow && request.getCartItemIds() != null && !request.getCartItemIds().isEmpty()) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "立即购买与购物车结算不能同时使用");
        }
        List<CartItem> cartItems;
        if (buyNow) {
            cartItems = List.of(toBuyNowCartItem(userId, request.getBuyNow()));
        } else {
            cartItems = cartService.selectOwnedItems(userId, request.getCartItemIds());
            if (request.getCartItemIds() != null && !request.getCartItemIds().isEmpty()) {
                long expected = request.getCartItemIds().stream().distinct().count();
                if (cartItems.size() < expected) {
                    throw BusinessException.of(ErrorCode.CART_ITEM_NOT_FOUND, "部分购物车商品不存在或不属于当前用户");
                }
            }
            if (cartItems.isEmpty()) {
                throw BusinessException.of(ErrorCode.CART_EMPTY);
            }
        }
        List<Long> productIds = cartItems.stream().map(CartItem::getProductId).distinct().sorted().toList();
        Map<Long, Product> products = new LinkedHashMap<>();
        for (Long productId : productIds) {
            Product product = productMapper.selectByIdForUpdate(productId);
            if (product == null) {
                throw BusinessException.of(ErrorCode.PRODUCT_NOT_FOUND);
            }
            products.put(productId, product);
        }
        Map<Long, ProductSpec> specs = loadSpecs(cartItems);
        Map<Long, WrapColor> wraps = loadWraps(cartItems);
        Map<Long, String> specFlowerSummaries = loadSpecFlowerSummaries(specs.values());
        Map<Long, String> productFlowerSummaries = loadProductFlowerSummaries(products.keySet());

        BigDecimal total = BigDecimal.ZERO;
        Map<Long, BigDecimal> productSubtotals = new LinkedHashMap<>();
        for (CartItem cartItem : cartItems) {
            Product product = products.get(cartItem.getProductId());
            if (product == null) {
                throw BusinessException.of(ErrorCode.PRODUCT_NOT_FOUND);
            }
            if (!ProductStatus.ON_SALE.name().equals(product.getStatus())) {
                throw BusinessException.of(ErrorCode.PRODUCT_OFF_SHELF,
                        "商品「" + product.getName() + "」已下架");
            }
            if (cartItem.getQuantity() > product.getStock()) {
                throw BusinessException.of(ErrorCode.STOCK_INSUFFICIENT,
                        "商品「" + product.getName() + "」库存不足，当前库存 " + product.getStock());
            }
            ProductSpec spec = resolveSpec(cartItem, specs, product);
            resolveWrap(cartItem, wraps);
            BigDecimal unitPrice = unitPrice(product, spec);
            BigDecimal subtotal = unitPrice.multiply(BigDecimal.valueOf(cartItem.getQuantity()))
                    .setScale(2, RoundingMode.HALF_UP);
            total = total.add(subtotal);
            productSubtotals.merge(product.getId(), subtotal, BigDecimal::add);
        }
        total = total.setScale(2, RoundingMode.HALF_UP);
        CouponService.CouponApplication couponApplication = couponService.resolveForOrder(
                userId, request.getUserCouponId(), total, productSubtotals);
        BigDecimal discountAmount = couponApplication == null
                ? BigDecimal.ZERO : couponApplication.discountAmount();
        BigDecimal payAmount = total.subtract(discountAmount).max(BigDecimal.ZERO)
                .setScale(2, RoundingMode.HALF_UP);
        AddressVO address = request.getAddressId() == null
                ? null
                : addressService.resolveForOrder(userId, request.getAddressId());
        BigDecimal receiverLongitude = address == null
                ? request.getReceiverLongitude() : address.getLongitude();
        BigDecimal receiverLatitude = address == null
                ? request.getReceiverLatitude() : address.getLatitude();
        Store store = storeService.resolveForOrder(request.getStoreId());
        BigDecimal deliveryDistanceKm = GeoUtils.distanceKm(
                store.getLongitude(), store.getLatitude(), receiverLongitude, receiverLatitude);
        DeliveryType deliveryType = DeliveryType.DELIVERY;
        if (deliveryDistanceKm != null && store.getDeliveryRadiusKm() != null
                && deliveryDistanceKm.compareTo(store.getDeliveryRadiusKm()) > 0) {
            deliveryType = DeliveryType.EXPRESS;
        }
        LocalDateTime deliveryAt = deliveryType == DeliveryType.EXPRESS
                ? null : request.getDeliveryAt();
        businessHourService.validateDelivery(deliveryAt);

        Order order = new Order();
        order.setOrderNo(OrderNoGenerator.nextOrderNo());
        order.setUserId(userId);
        order.setTotalAmount(total);
        order.setDiscountAmount(discountAmount);
        order.setPayAmount(payAmount);
        if (couponApplication != null) {
            order.setCouponName(couponApplication.userCoupon().getName());
            order.setUserCouponId(couponApplication.userCoupon().getId());
        }
        order.setStatus(OrderStatus.PENDING_PAYMENT.name());
        order.setReceiverName(address == null ? request.getReceiverName() : address.getReceiverName());
        order.setReceiverPhone(address == null ? request.getReceiverPhone() : address.getReceiverPhone());
        order.setReceiverAddress(address == null ? request.getReceiverAddress() : address.getFullAddress());
        order.setReceiverLongitude(receiverLongitude);
        order.setReceiverLatitude(receiverLatitude);
        order.setStoreId(store.getId());
        order.setStoreName(store.getName());
        order.setStoreAddress(storeService.fullAddress(store));
        order.setStoreLongitude(store.getLongitude());
        order.setStoreLatitude(store.getLatitude());
        order.setDeliveryType(deliveryType.name());
        order.setDeliveryDistanceKm(deliveryDistanceKm);
        order.setRemark(request.getRemark());
        order.setGreetingCard(StringUtils.hasText(request.getGreetingCard())
                ? request.getGreetingCard().trim() : null);
        order.setDeliveryAt(deliveryAt);
        order.setPaymentExpireAt(LocalDateTime.now()
                .plusMinutes(orderSettingService.paymentTimeoutMinutes()));
        order.setVersion(0);
        orderMapper.insert(order);
        if (couponApplication != null) {
            couponService.markUsed(couponApplication.userCoupon().getId(), userId, order.getId());
        }

        List<OrderItem> orderItems = new ArrayList<>();
        List<CartItem> sortedItems = cartItems.stream()
                .sorted(Comparator.comparing(CartItem::getProductId))
                .toList();
        for (CartItem cartItem : sortedItems) {
            Product product = products.get(cartItem.getProductId());
            ProductSpec spec = resolveSpec(cartItem, specs, product);
            WrapColor wrap = resolveWrap(cartItem, wraps);
            BigDecimal unitPrice = unitPrice(product, spec);
            int quantity = cartItem.getQuantity();
            int stockBefore = product.getStock();
            int updated = productMapper.deductStock(product.getId(), quantity);
            if (updated == 0) {
                throw BusinessException.of(ErrorCode.STOCK_INSUFFICIENT,
                        "商品「" + product.getName() + "」库存不足，请调整数量后重试");
            }
            productMapper.offShelfIfSoldOut(product.getId());
            OrderItem item = new OrderItem();
            item.setOrderId(order.getId());
            item.setProductId(product.getId());
            item.setProductName(product.getName());
            item.setProductImage(product.getImageUrl());
            item.setCategory(product.getCategory());
            item.setSpecId(spec == null ? 0L : spec.getId());
            item.setSpecName(spec == null ? null : spec.getName());
            item.setWrapId(wrap == null ? 0L : wrap.getId());
            item.setWrapName(wrap == null ? null : wrap.getName());
            item.setFlowerSummary(resolveFlowerSummary(cartItem, spec, specFlowerSummaries,
                    productFlowerSummaries));
            item.setGiftAccessories(product.getGiftAccessories() == null
                    ? null : product.getGiftAccessories().trim());
            item.setUnitPrice(unitPrice);
            item.setQuantity(quantity);
            item.setSubtotal(unitPrice.multiply(BigDecimal.valueOf(quantity))
                    .setScale(2, RoundingMode.HALF_UP));
            item.setReviewed(0);
            orderItemMapper.insert(item);
            orderItems.add(item);
            inventoryService.recordMovement(product.getId(), product.getName(),
                    InventoryChangeType.ORDER_DEDUCT, -quantity, stockBefore, stockBefore - quantity,
                    order.getOrderNo(), "创建订单扣减库存");
            product.setStock(stockBefore - quantity);
        }
        if (!buyNow) {
            cartService.removeItems(sortedItems);
        }
        evictProductCaches(sortedItems.stream().map(CartItem::getProductId).toList());
        userBehaviorService.evict(userId);
        Order saved = orderMapper.selectById(order.getId());
        OrderVO vo = OrderVO.from(saved, orderItems);
        fillBuyerInfo(List.of(saved), List.of(vo));
        return vo;
    }

    public PageResult<OrderVO> pageForUser(Long userId, long page, long size, String status, String keyword) {
        String search = StringUtils.hasText(keyword) ? keyword.trim() : null;
        String pattern = search == null ? null : "%" + search + "%";
        IPage<Order> orderPage = orderMapper.selectPage(com.flower.mall.common.api.PageUtils.of(page, size),
                Wrappers.<Order>lambdaQuery()
                        .eq(Order::getUserId, userId)
                        .eq(StringUtils.hasText(status), Order::getStatus, status)
                        .and(pattern != null, wrapper -> wrapper
                                .like(Order::getOrderNo, search)
                                .or().like(Order::getReceiverName, search)
                                .or().like(Order::getReceiverPhone, search)
                                .or().apply("EXISTS (SELECT 1 FROM order_item oi "
                                                + "WHERE oi.order_id = shop_order.id "
                                                + "AND oi.product_name LIKE {0})",
                                        pattern))
                        .orderByDesc(Order::getId));
        return toPageResult(orderPage, false);
    }

    public PageResult<OrderVO> pageForStaff(long page, long size, String status, String keyword,
                                            LocalDateTime start, LocalDateTime end) {
        String search = StringUtils.hasText(keyword) ? keyword.trim() : null;
        String pattern = search == null ? null : "%" + search + "%";
        Long staffStoreId = currentStaffStoreId();
        IPage<Order> orderPage = orderMapper.selectPage(com.flower.mall.common.api.PageUtils.of(page, size),
                Wrappers.<Order>lambdaQuery()
                        .eq(StringUtils.hasText(status), Order::getStatus, status)
                        .eq(staffStoreId != null, Order::getStoreId, staffStoreId)
                        .and(pattern != null, wrapper -> wrapper
                                .like(Order::getOrderNo, search)
                                .or().like(Order::getReceiverName, search)
                                .or().like(Order::getReceiverPhone, search)
                                .or().apply("EXISTS (SELECT 1 FROM sys_user u "
                                                + "WHERE u.id = shop_order.user_id "
                                                + "AND (u.nickname LIKE {0} OR u.username LIKE {0}))",
                                        pattern)
                                .or().apply("EXISTS (SELECT 1 FROM order_item oi "
                                                + "WHERE oi.order_id = shop_order.id "
                                                + "AND oi.product_name LIKE {0})",
                                        pattern))
                        .ge(start != null, Order::getCreatedAt, start)
                        .le(end != null, Order::getCreatedAt, end)
                        .orderByDesc(Order::getId));
        return toPageResult(orderPage, true);
    }

    public OrderVO detailForUser(Long orderId) {
        Order order = getOwnedOrder(orderId, SecurityUtils.currentUserId());
        return OrderVO.from(order, items(orderId));
    }

    public OrderVO detailForStaff(Long orderId) {
        Order order = getRequired(orderId);
        assertStaffStoreAccess(order);
        OrderVO vo = OrderVO.from(order, items(orderId));
        fillBuyerInfo(List.of(order), List.of(vo));
        return vo;
    }

    public Order getRequired(Long orderId) {
        Order order = orderMapper.selectById(orderId);
        if (order == null) {
            throw BusinessException.of(ErrorCode.ORDER_NOT_FOUND);
        }
        return order;
    }

    public Order getOwnedOrder(Long orderId, Long userId) {
        Order order = orderMapper.selectOne(Wrappers.<Order>lambdaQuery()
                .eq(Order::getId, orderId)
                .eq(Order::getUserId, userId));
        if (order == null) {
            throw BusinessException.of(ErrorCode.ORDER_NOT_FOUND);
        }
        return order;
    }

    public List<OrderItem> items(Long orderId) {
        return orderItemMapper.selectList(Wrappers.<OrderItem>lambdaQuery()
                .eq(OrderItem::getOrderId, orderId)
                .orderByAsc(OrderItem::getId));
    }

    @Transactional
    public OrderVO cancelByUser(Long orderId, String reason) {
        Long userId = SecurityUtils.currentUserId();
        Order order = getOwnedOrderForUpdate(orderId, userId);
        if (!OrderStatus.PENDING_PAYMENT.name().equals(order.getStatus())) {
            throw BusinessException.of(ErrorCode.ORDER_STATE_INVALID, "仅待支付订单可以取消");
        }
        String finalReason = StringUtils.hasText(reason) ? reason : "用户主动取消";
        int updated = orderMapper.update(null, Wrappers.<Order>lambdaUpdate()
                .eq(Order::getId, orderId)
                .eq(Order::getUserId, userId)
                .eq(Order::getStatus, OrderStatus.PENDING_PAYMENT.name())
                .set(Order::getStatus, OrderStatus.CANCELLED.name())
                .set(Order::getCancelReason, finalReason)
                .set(Order::getUpdatedAt, LocalDateTime.now()));
        if (updated == 0) {
            throw BusinessException.of(ErrorCode.ORDER_STATE_INVALID, "订单状态已变化，请刷新后重试");
        }
        List<OrderItem> orderItems = items(orderId);
        restoreStock(order, orderItems, InventoryChangeType.ORDER_CANCEL, "取消订单回补库存");
        closePendingPayments(orderId);
        couponService.releaseForOrder(orderId);
        evictProductCaches(orderItems.stream().map(OrderItem::getProductId).toList());
        userBehaviorService.evict(userId);
        return OrderVO.from(getRequired(orderId), orderItems);
    }

    @Transactional
    public OrderVO cancelByStaff(Long orderId, String reason) {
        Order order = getRequiredForUpdate(orderId);
        assertStaffStoreAccess(order);
        boolean paid = OrderStatus.PAID.name().equals(order.getStatus());
        if (!paid && !OrderStatus.PENDING_PAYMENT.name().equals(order.getStatus())) {
            throw BusinessException.of(ErrorCode.ORDER_STATE_INVALID, "仅待支付或已支付订单可以取消");
        }
        String finalReason = StringUtils.hasText(reason) ? reason : "店员取消订单";
        int updated = orderMapper.update(null, Wrappers.<Order>lambdaUpdate()
                .eq(Order::getId, orderId)
                .in(Order::getStatus, OrderStatus.PENDING_PAYMENT.name(), OrderStatus.PAID.name())
                .set(Order::getStatus, OrderStatus.CANCELLED.name())
                .set(Order::getCancelReason, finalReason)
                .set(Order::getUpdatedAt, LocalDateTime.now()));
        if (updated == 0) {
            throw BusinessException.of(ErrorCode.ORDER_STATE_INVALID, "订单状态已变化，请刷新后重试");
        }
        List<OrderItem> orderItems = items(orderId);
        restoreStock(order, orderItems, InventoryChangeType.ORDER_CANCEL, "取消订单回补库存");
        if (paid) {
            refundPayments(orderId);
            decreaseSales(orderItems);
        } else {
            closePendingPayments(orderId);
        }
        couponService.releaseForOrder(orderId);
        evictProductCaches(orderItems.stream().map(OrderItem::getProductId).toList());
        userBehaviorService.evict(order.getUserId());
        return OrderVO.from(getRequired(orderId), orderItems);
    }

    @Transactional
    public OrderVO quickRefundByUser(Long orderId, String reason) {
        Order order = getOwnedOrderForUpdate(orderId, SecurityUtils.currentUserId());
        return performQuickRefund(order, reason);
    }

    @Transactional
    public OrderVO quickRefund(Long orderId, String reason) {
        Order order = getRequiredForUpdate(orderId);
        assertStaffStoreAccess(order);
        return performQuickRefund(order, reason);
    }

    private OrderVO performQuickRefund(Order order, String reason) {
        Long orderId = order.getId();
        if (!OrderStatus.PAID.name().equals(order.getStatus())) {
            throw BusinessException.of(ErrorCode.ORDER_STATE_INVALID, "仅已支付且未接单的订单可以快速退款");
        }
        String note = "快速退款";
        if (StringUtils.hasText(reason)) {
            note = note + "：" + reason.trim();
        }
        int updated = orderMapper.update(null, Wrappers.<Order>lambdaUpdate()
                .eq(Order::getId, orderId)
                .eq(Order::getUserId, order.getUserId())
                .eq(Order::getStatus, OrderStatus.PAID.name())
                .set(Order::getStatus, OrderStatus.REFUNDED.name())
                .set(Order::getAfterSaleReason, note)
                .set(Order::getUpdatedAt, LocalDateTime.now()));
        if (updated == 0) {
            throw BusinessException.of(ErrorCode.ORDER_STATE_INVALID, "订单状态已变化，请刷新后重试");
        }
        List<OrderItem> orderItems = items(orderId);
        refundPayments(orderId);
        couponService.releaseForOrder(orderId);
        restoreStock(order, orderItems, InventoryChangeType.AFTER_SALE_RESTORE, "快速退款回补库存");
        decreaseSales(orderItems);
        evictProductCaches(orderItems.stream().map(OrderItem::getProductId).toList());
        userBehaviorService.evict(order.getUserId());
        return OrderVO.from(getRequired(orderId), orderItems);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public boolean cancelExpiredOrder(Long orderId) {
        Order order = orderMapper.selectByIdForUpdate(orderId);
        return cancelExpiredLocked(order);
    }

    public boolean cancelExpiredLocked(Order order) {
        if (order == null
                || !OrderStatus.PENDING_PAYMENT.name().equals(order.getStatus())
                || order.getPaymentExpireAt() == null) {
            return false;
        }
        LocalDateTime now = LocalDateTime.now();
        if (order.getPaymentExpireAt().isAfter(now)) {
            return false;
        }
        Long orderId = order.getId();
        int updated = orderMapper.update(null, Wrappers.<Order>lambdaUpdate()
                .eq(Order::getId, orderId)
                .eq(Order::getStatus, OrderStatus.PENDING_PAYMENT.name())
                .le(Order::getPaymentExpireAt, now)
                .set(Order::getStatus, OrderStatus.CANCELLED.name())
                .set(Order::getCancelReason, PAYMENT_EXPIRED_CANCEL_REASON)
                .set(Order::getUpdatedAt, now));
        if (updated == 0) {
            return false;
        }
        List<OrderItem> orderItems = items(orderId);
        restoreStock(order, orderItems, InventoryChangeType.ORDER_CANCEL, "支付超时自动取消，回补库存");
        closePendingPayments(orderId);
        couponService.releaseForOrder(orderId);
        evictProductCaches(orderItems.stream().map(OrderItem::getProductId).toList());
        userBehaviorService.evict(order.getUserId());
        return true;
    }

    @Transactional
    public OrderVO applyAfterSale(Long orderId, String reason) {
        Long userId = SecurityUtils.currentUserId();
        Order order = getOwnedOrderForUpdate(orderId, userId);
        if (!OrderStatus.COMPLETED.name().equals(order.getStatus())) {
            throw BusinessException.of(ErrorCode.ORDER_STATE_INVALID, "仅已完成订单可以申请售后");
        }
        int updated = orderMapper.update(null, Wrappers.<Order>lambdaUpdate()
                .eq(Order::getId, orderId)
                .eq(Order::getUserId, userId)
                .eq(Order::getStatus, OrderStatus.COMPLETED.name())
                .set(Order::getStatus, OrderStatus.AFTER_SALE.name())
                .set(Order::getAfterSaleReason, reason)
                .set(Order::getUpdatedAt, LocalDateTime.now()));
        if (updated == 0) {
            throw BusinessException.of(ErrorCode.ORDER_STATE_INVALID, "订单状态已变化，请刷新后重试");
        }
        return OrderVO.from(getRequired(orderId), items(orderId));
    }

    @Transactional
    public OrderVO handleAfterSale(Long orderId, AfterSaleHandleRequest request) {
        Order order = getRequiredForUpdate(orderId);
        assertStaffStoreAccess(order);
        if (!OrderStatus.AFTER_SALE.name().equals(order.getStatus())) {
            throw BusinessException.of(ErrorCode.ORDER_STATE_INVALID, "订单不在售后处理中");
        }
        boolean approved = Boolean.TRUE.equals(request.getApproved());
        String targetStatus = approved ? OrderStatus.REFUNDED.name() : OrderStatus.COMPLETED.name();
        String note = approved ? "同意退款" : "拒绝退款";
        if (StringUtils.hasText(request.getRemark())) {
            note = note + "：" + request.getRemark();
        }
        String reason = order.getAfterSaleReason() == null
                ? note
                : order.getAfterSaleReason() + " | " + note;
        int updated = orderMapper.update(null, Wrappers.<Order>lambdaUpdate()
                .eq(Order::getId, orderId)
                .eq(Order::getStatus, OrderStatus.AFTER_SALE.name())
                .set(Order::getStatus, targetStatus)
                .set(Order::getAfterSaleReason, reason)
                .set(Order::getUpdatedAt, LocalDateTime.now()));
        if (updated == 0) {
            throw BusinessException.of(ErrorCode.ORDER_STATE_INVALID, "订单状态已变化，请刷新后重试");
        }
        List<OrderItem> orderItems = items(orderId);
        if (approved) {
            refundPayments(orderId);
            couponService.releaseForOrder(orderId);
            restoreStock(order, orderItems, InventoryChangeType.AFTER_SALE_RESTORE, "售后退款回补库存");
            decreaseSales(orderItems);
            evictProductCaches(orderItems.stream().map(OrderItem::getProductId).toList());
        }
        userBehaviorService.evict(order.getUserId());
        return OrderVO.from(getRequired(orderId), orderItems);
    }

    @Transactional
    public void refundPayments(Long orderId) {
        paymentRecordMapper.update(null, Wrappers.<PaymentRecord>lambdaUpdate()
                .eq(PaymentRecord::getOrderId, orderId)
                .eq(PaymentRecord::getStatus, PaymentStatus.SUCCESS.name())
                .set(PaymentRecord::getStatus, PaymentStatus.REFUNDED.name()));
    }

    public void decreaseSales(List<OrderItem> orderItems) {
        for (OrderItem item : orderItems) {
            productMapper.decreaseSales(item.getProductId(), item.getQuantity());
        }
    }

    private void closePendingPayments(Long orderId) {
        paymentRecordMapper.update(null, Wrappers.<PaymentRecord>lambdaUpdate()
                .eq(PaymentRecord::getOrderId, orderId)
                .eq(PaymentRecord::getStatus, PaymentStatus.PENDING.name())
                .set(PaymentRecord::getStatus, PaymentStatus.FAILED.name()));
    }

    private void restoreStock(Order order, List<OrderItem> orderItems,
                              InventoryChangeType changeType, String remark) {
        List<OrderItem> sortedItems = orderItems.stream()
                .sorted(Comparator.comparing(OrderItem::getProductId))
                .toList();
        for (OrderItem item : sortedItems) {
            Product product = productMapper.selectByIdForUpdate(item.getProductId());
            if (product == null) {
                continue;
            }
            int stockBefore = product.getStock();
            int restored = productMapper.restoreStock(item.getProductId(), item.getQuantity());
            if (restored == 0) {
                throw BusinessException.of(ErrorCode.PRODUCT_NOT_FOUND);
            }
            inventoryService.recordMovement(item.getProductId(), item.getProductName(), changeType,
                    item.getQuantity(), stockBefore, stockBefore + item.getQuantity(),
                    order.getOrderNo(), remark);
        }
    }

    private void evictProductCaches(List<Long> productIds) {
        productIds.stream().distinct().forEach(productId ->
                cacheService.evict(CacheKeys.productDetail(productId)));
        cacheService.evict(CacheKeys.HOT_PRODUCTS);
        catalogCache.invalidate();
    }

    private Map<Long, ProductSpec> loadSpecs(List<CartItem> cartItems) {
        List<Long> specIds = cartItems.stream()
                .map(CartItem::getSpecId)
                .filter(id -> id != null && id > 0)
                .distinct()
                .toList();
        if (specIds.isEmpty()) {
            return Map.of();
        }
        return productSpecMapper.selectBatchIds(specIds).stream()
                .collect(Collectors.toMap(ProductSpec::getId, Function.identity()));
    }

    private Map<Long, WrapColor> loadWraps(List<CartItem> cartItems) {
        List<Long> wrapIds = cartItems.stream()
                .map(CartItem::getWrapId)
                .filter(id -> id != null && id > 0)
                .distinct()
                .toList();
        if (wrapIds.isEmpty()) {
            return Map.of();
        }
        return wrapColorMapper.selectBatchIds(wrapIds).stream()
                .collect(Collectors.toMap(WrapColor::getId, Function.identity()));
    }

    private Map<Long, String> loadSpecFlowerSummaries(java.util.Collection<ProductSpec> specs) {
        List<Long> specIds = specs.stream()
                .map(ProductSpec::getId)
                .filter(java.util.Objects::nonNull)
                .distinct()
                .toList();
        if (specIds.isEmpty()) {
            return Map.of();
        }
        List<ProductSpecFlower> links = productSpecFlowerMapper.selectList(
                Wrappers.<ProductSpecFlower>lambdaQuery()
                        .in(ProductSpecFlower::getSpecId, specIds)
                        .orderByAsc(ProductSpecFlower::getId));
        Map<Long, FlowerMaterial> materials = loadMaterials(links.stream()
                .map(ProductSpecFlower::getMaterialId)
                .toList());
        return links.stream()
                .collect(Collectors.groupingBy(ProductSpecFlower::getSpecId, LinkedHashMap::new,
                        Collectors.toList()))
                .entrySet().stream()
                .collect(Collectors.toMap(Map.Entry::getKey,
                        entry -> formatSpecFlowerSummary(entry.getValue(), materials)));
    }

    private Map<Long, String> loadProductFlowerSummaries(java.util.Collection<Long> productIds) {
        List<Long> ids = productIds.stream()
                .filter(java.util.Objects::nonNull)
                .distinct()
                .toList();
        if (ids.isEmpty()) {
            return Map.of();
        }
        List<ProductFlowerMaterial> links = productFlowerMaterialMapper.selectList(
                Wrappers.<ProductFlowerMaterial>lambdaQuery()
                        .in(ProductFlowerMaterial::getProductId, ids)
                        .orderByAsc(ProductFlowerMaterial::getSortOrder)
                        .orderByAsc(ProductFlowerMaterial::getId));
        Map<Long, FlowerMaterial> materials = loadMaterials(links.stream()
                .map(ProductFlowerMaterial::getMaterialId)
                .toList());
        return links.stream()
                .collect(Collectors.groupingBy(ProductFlowerMaterial::getProductId, LinkedHashMap::new,
                        Collectors.toList()))
                .entrySet().stream()
                .collect(Collectors.toMap(Map.Entry::getKey,
                        entry -> formatProductFlowerSummary(entry.getValue(), materials)));
    }

    private Map<Long, FlowerMaterial> loadMaterials(List<Long> materialIds) {
        List<Long> ids = materialIds.stream()
                .filter(java.util.Objects::nonNull)
                .distinct()
                .toList();
        if (ids.isEmpty()) {
            return Map.of();
        }
        return flowerMaterialMapper.selectBatchIds(ids).stream()
                .collect(Collectors.toMap(FlowerMaterial::getId, Function.identity()));
    }

    private String formatSpecFlowerSummary(List<ProductSpecFlower> flowers,
                                           Map<Long, FlowerMaterial> materials) {
        String summary = flowers.stream()
                .map(flower -> {
                    FlowerMaterial material = materials.get(flower.getMaterialId());
                    if (material == null || !StringUtils.hasText(material.getName())) {
                        return null;
                    }
                    return flower.getQuantity() == null
                            ? material.getName()
                            : material.getName() + " ×" + flower.getQuantity();
                })
                .filter(StringUtils::hasText)
                .collect(Collectors.joining("、"));
        return limit(summary, 500);
    }

    private String formatProductFlowerSummary(List<ProductFlowerMaterial> links,
                                              Map<Long, FlowerMaterial> materials) {
        String summary = links.stream()
                .map(link -> materials.get(link.getMaterialId()))
                .filter(material -> material != null && StringUtils.hasText(material.getName()))
                .map(FlowerMaterial::getName)
                .collect(Collectors.joining("、"));
        return limit(summary, 500);
    }

    private String resolveFlowerSummary(CartItem cartItem, ProductSpec spec,
                                        Map<Long, String> specSummaries,
                                        Map<Long, String> productSummaries) {
        if (spec != null) {
            String summary = specSummaries.get(spec.getId());
            if (StringUtils.hasText(summary)) {
                return summary;
            }
        }
        return productSummaries.get(cartItem.getProductId());
    }

    private String limit(String value, int maxLength) {
        if (!StringUtils.hasText(value)) {
            return "";
        }
        return value.length() <= maxLength ? value : value.substring(0, maxLength);
    }

    private CartItem toBuyNowCartItem(Long userId, BuyNowItemRequest request) {
        CartItem item = new CartItem();
        item.setUserId(userId);
        item.setProductId(request.getProductId());
        item.setSpecId(normalizeOptionId(request.getSpecId()));
        item.setWrapId(normalizeOptionId(request.getWrapId()));
        item.setQuantity(request.getQuantity());
        return item;
    }

    private Long normalizeOptionId(Long optionId) {
        return optionId == null || optionId <= 0 ? 0L : optionId;
    }

    private ProductSpec resolveSpec(CartItem cartItem, Map<Long, ProductSpec> specs, Product product) {
        if (cartItem.getSpecId() == null || cartItem.getSpecId() <= 0) {
            return null;
        }
        ProductSpec spec = specs.get(cartItem.getSpecId());
        if (spec == null || spec.getEnabled() == null || spec.getEnabled() != 1
                || !product.getId().equals(spec.getProductId())) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "所选规格已失效，请重新选择");
        }
        return spec;
    }

    private WrapColor resolveWrap(CartItem cartItem, Map<Long, WrapColor> wraps) {
        if (cartItem.getWrapId() == null || cartItem.getWrapId() <= 0) {
            return null;
        }
        WrapColor wrap = wraps.get(cartItem.getWrapId());
        if (wrap == null || wrap.getEnabled() == null || wrap.getEnabled() != 1) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "所选包装色系已失效，请重新选择");
        }
        return wrap;
    }

    private BigDecimal unitPrice(Product product, ProductSpec spec) {
        return spec != null && spec.getPrice() != null ? spec.getPrice() : product.getPrice();
    }

    private PageResult<OrderVO> toPageResult(IPage<Order> orderPage, boolean includeBuyer) {
        List<Order> orders = orderPage.getRecords();
        Map<Long, List<OrderItem>> itemsMap = loadItemsByOrderIds(
                orders.stream().map(Order::getId).toList());
        List<OrderVO> records = orders.stream()
                .map(order -> OrderVO.from(order, itemsMap.getOrDefault(order.getId(), List.of())))
                .toList();
        if (includeBuyer) {
            fillBuyerInfo(orders, records);
        }
        return PageResult.of(records, orderPage.getTotal(), orderPage.getCurrent(), orderPage.getSize());
    }

    private Map<Long, List<OrderItem>> loadItemsByOrderIds(List<Long> orderIds) {
        if (orderIds.isEmpty()) {
            return Map.of();
        }
        return orderItemMapper.selectList(Wrappers.<OrderItem>lambdaQuery()
                        .in(OrderItem::getOrderId, orderIds)
                        .orderByAsc(OrderItem::getId))
                .stream()
                .collect(Collectors.groupingBy(OrderItem::getOrderId, LinkedHashMap::new, Collectors.toList()));
    }

    private void fillBuyerInfo(List<Order> orders, List<OrderVO> vos) {
        List<Long> userIds = orders.stream().map(Order::getUserId).distinct().toList();
        if (userIds.isEmpty()) {
            return;
        }
        Map<Long, User> users = userMapper.selectBatchIds(userIds).stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));
        for (OrderVO vo : vos) {
            User user = users.get(vo.getUserId());
            if (user != null) {
                vo.setBuyerUsername(user.getUsername());
                vo.setBuyerNickname(user.getNickname());
                vo.setBuyerPhone(user.getPhone());
            }
        }
    }

    private Long currentStaffStoreId() {
        AuthUser authUser = SecurityUtils.currentUserOrNull();
        if (authUser == null || authUser.getRole() != UserRole.STAFF) {
            return null;
        }
        User user = userMapper.selectById(authUser.getId());
        return user == null ? null : user.getStoreId();
    }

    private Order getRequiredForUpdate(Long orderId) {
        Order order = orderMapper.selectByIdForUpdate(orderId);
        if (order == null) {
            throw BusinessException.of(ErrorCode.ORDER_NOT_FOUND);
        }
        return order;
    }

    private Order getOwnedOrderForUpdate(Long orderId, Long userId) {
        Order order = orderMapper.selectOwnedByIdForUpdate(orderId, userId);
        if (order == null) {
            throw BusinessException.of(ErrorCode.ORDER_NOT_FOUND);
        }
        return order;
    }

    private void assertStaffStoreAccess(Order order) {
        Long staffStoreId = currentStaffStoreId();
        if (staffStoreId == null) {
            return;
        }
        if (order.getStoreId() == null || !staffStoreId.equals(order.getStoreId())) {
            throw BusinessException.of(ErrorCode.ORDER_ACCESS_DENIED);
        }
    }

}
