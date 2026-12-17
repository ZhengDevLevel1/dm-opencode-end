package com.flower.mall.module.payment.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.flower.mall.common.enums.OrderStatus;
import com.flower.mall.common.enums.PaymentStatus;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.common.exception.PaymentExpiredException;
import com.flower.mall.common.util.OrderNoGenerator;
import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.module.order.entity.Order;
import com.flower.mall.module.order.entity.OrderItem;
import com.flower.mall.module.order.mapper.OrderItemMapper;
import com.flower.mall.module.order.mapper.OrderMapper;
import com.flower.mall.module.order.service.OrderService;
import com.flower.mall.module.payment.dto.PaymentVO;
import com.flower.mall.module.payment.entity.PaymentRecord;
import com.flower.mall.module.payment.mapper.PaymentRecordMapper;
import com.flower.mall.module.product.mapper.ProductMapper;
import com.flower.mall.module.recommendation.service.RecommendationCatalogCache;
import com.flower.mall.module.recommendation.service.UserBehaviorService;
import com.flower.mall.support.CacheKeys;
import com.flower.mall.support.CacheService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class PaymentService {

    private final PaymentRecordMapper paymentRecordMapper;
    private final OrderMapper orderMapper;
    private final OrderItemMapper orderItemMapper;
    private final ProductMapper productMapper;
    private final CacheService cacheService;
    private final RecommendationCatalogCache catalogCache;
    private final UserBehaviorService userBehaviorService;
    private final OrderService orderService;

    @Transactional(isolation = Isolation.READ_COMMITTED, noRollbackFor = PaymentExpiredException.class)
    public PaymentVO createOrGet(Long orderId) {
        Long userId = SecurityUtils.currentUserId();
        Order order = getOwnedOrderForUpdate(orderId, userId);
        if (OrderStatus.PAID.name().equals(order.getStatus())) {
            throw BusinessException.of(ErrorCode.PAYMENT_DUPLICATE);
        }
        if (isAutoExpiredCancelled(order)) {
            throw new PaymentExpiredException();
        }
        if (!OrderStatus.PENDING_PAYMENT.name().equals(order.getStatus())) {
            throw BusinessException.of(ErrorCode.ORDER_STATE_INVALID, "当前订单状态不能发起支付");
        }
        assertNotExpired(order);
        PaymentRecord existing = paymentRecordMapper.selectOne(Wrappers.<PaymentRecord>lambdaQuery()
                .eq(PaymentRecord::getOrderId, orderId)
                .eq(PaymentRecord::getStatus, PaymentStatus.PENDING.name())
                .orderByDesc(PaymentRecord::getId)
                .last("LIMIT 1"));
        if (existing != null) {
            return PaymentVO.from(existing);
        }
        PaymentRecord payment = new PaymentRecord();
        payment.setPaymentNo(OrderNoGenerator.nextPaymentNo());
        payment.setOrderId(order.getId());
        payment.setOrderNo(order.getOrderNo());
        payment.setUserId(userId);
        payment.setAmount(order.getPayAmount());
        payment.setChannel("MOCK");
        payment.setStatus(PaymentStatus.PENDING.name());
        paymentRecordMapper.insert(payment);
        return PaymentVO.from(payment);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED, noRollbackFor = PaymentExpiredException.class)
    public PaymentVO mockCallback(String paymentNo) {
        Long userId = SecurityUtils.currentUserId();
        PaymentRecord located = paymentRecordMapper.selectOne(Wrappers.<PaymentRecord>lambdaQuery()
                .eq(PaymentRecord::getPaymentNo, paymentNo)
                .eq(PaymentRecord::getUserId, userId));
        if (located == null) {
            throw BusinessException.of(ErrorCode.PAYMENT_NOT_FOUND);
        }
        Order order = orderMapper.selectByIdForUpdate(located.getOrderId());
        if (order == null) {
            throw BusinessException.of(ErrorCode.ORDER_NOT_FOUND);
        }
        PaymentRecord payment = paymentRecordMapper.selectByIdForUpdate(located.getId());
        if (payment == null) {
            throw BusinessException.of(ErrorCode.PAYMENT_NOT_FOUND);
        }
        if (PaymentStatus.SUCCESS.name().equals(payment.getStatus())) {
            return PaymentVO.from(payment);
        }
        if (!PaymentStatus.PENDING.name().equals(payment.getStatus())) {
            throw BusinessException.of(ErrorCode.PAYMENT_STATE_INVALID, "支付记录状态不允许回调");
        }
        if (isAutoExpiredCancelled(order)) {
            throw new PaymentExpiredException();
        }
        if (!OrderStatus.PENDING_PAYMENT.name().equals(order.getStatus())) {
            throw BusinessException.of(ErrorCode.ORDER_STATE_INVALID, "订单状态已变化，不能完成支付");
        }
        assertNotExpired(order);
        LocalDateTime now = LocalDateTime.now();
        int paymentUpdated = paymentRecordMapper.update(null, Wrappers.<PaymentRecord>lambdaUpdate()
                .eq(PaymentRecord::getId, payment.getId())
                .eq(PaymentRecord::getStatus, PaymentStatus.PENDING.name())
                .set(PaymentRecord::getStatus, PaymentStatus.SUCCESS.name())
                .set(PaymentRecord::getPaidAt, now)
                .set(PaymentRecord::getCallbackAt, now));
        if (paymentUpdated == 0) {
            throw BusinessException.of(ErrorCode.PAYMENT_STATE_INVALID, "支付状态已变化，请刷新后重试");
        }
        int orderUpdated = orderMapper.update(null, Wrappers.<Order>lambdaUpdate()
                .eq(Order::getId, order.getId())
                .eq(Order::getStatus, OrderStatus.PENDING_PAYMENT.name())
                .and(wrapper -> wrapper.isNull(Order::getPaymentExpireAt)
                        .or().gt(Order::getPaymentExpireAt, now))
                .set(Order::getStatus, OrderStatus.PAID.name())
                .set(Order::getPaidAt, now)
                .set(Order::getUpdatedAt, now));
        if (orderUpdated == 0) {
            throw BusinessException.of(ErrorCode.ORDER_STATE_INVALID, "订单状态已变化，不能完成支付");
        }
        paymentRecordMapper.update(null, Wrappers.<PaymentRecord>lambdaUpdate()
                .eq(PaymentRecord::getOrderId, order.getId())
                .eq(PaymentRecord::getStatus, PaymentStatus.PENDING.name())
                .ne(PaymentRecord::getId, payment.getId())
                .set(PaymentRecord::getStatus, PaymentStatus.FAILED.name())
                .set(PaymentRecord::getCallbackAt, now));
        List<OrderItem> items = orderItemMapper.selectList(Wrappers.<OrderItem>lambdaQuery()
                .eq(OrderItem::getOrderId, order.getId()));
        for (OrderItem item : items) {
            productMapper.increaseSales(item.getProductId(), item.getQuantity());
            cacheService.evict(CacheKeys.productDetail(item.getProductId()));
        }
        cacheService.evict(CacheKeys.HOT_PRODUCTS);
        catalogCache.invalidate();
        userBehaviorService.evict(order.getUserId());
        return PaymentVO.from(paymentRecordMapper.selectById(payment.getId()));
    }

    public PaymentVO latestByOrder(Long orderId) {
        Long userId = SecurityUtils.currentUserId();
        getOwnedOrder(orderId, userId);
        PaymentRecord payment = paymentRecordMapper.selectOne(Wrappers.<PaymentRecord>lambdaQuery()
                .eq(PaymentRecord::getOrderId, orderId)
                .eq(PaymentRecord::getStatus, PaymentStatus.SUCCESS.name())
                .orderByDesc(PaymentRecord::getId)
                .last("LIMIT 1"));
        if (payment == null) {
            payment = paymentRecordMapper.selectOne(Wrappers.<PaymentRecord>lambdaQuery()
                    .eq(PaymentRecord::getOrderId, orderId)
                    .orderByDesc(PaymentRecord::getId)
                    .last("LIMIT 1"));
        }
        return payment == null ? null : PaymentVO.from(payment);
    }

    private boolean isAutoExpiredCancelled(Order order) {
        return OrderStatus.CANCELLED.name().equals(order.getStatus())
                && OrderService.PAYMENT_EXPIRED_CANCEL_REASON.equals(order.getCancelReason())
                && order.getPaymentExpireAt() != null
                && !order.getPaymentExpireAt().isAfter(LocalDateTime.now());
    }

    private void assertNotExpired(Order order) {
        if (order.getPaymentExpireAt() == null) {
            return;
        }
        if (!order.getPaymentExpireAt().isAfter(LocalDateTime.now())) {
            orderService.cancelExpiredLocked(order);
            throw new PaymentExpiredException();
        }
    }

    private Order getOwnedOrder(Long orderId, Long userId) {
        Order order = orderMapper.selectOne(Wrappers.<Order>lambdaQuery()
                .eq(Order::getId, orderId)
                .eq(Order::getUserId, userId));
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
}
