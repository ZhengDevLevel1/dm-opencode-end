package com.flower.mall.module.order.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.flower.mall.common.enums.OrderStatus;
import com.flower.mall.module.order.entity.Order;
import com.flower.mall.module.order.mapper.OrderMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class OrderExpiryService {

    private final OrderMapper orderMapper;
    private final OrderService orderService;

    @Scheduled(fixedDelayString = "${app.order.payment-expiry-scan-ms:30000}")
    public void cancelExpiredOrders() {
        for (Long orderId : expiredOrderIds(null, 100)) {
            cancelQuietly(orderId);
        }
    }

    public void cancelExpiredForUser(Long userId) {
        for (Long orderId : expiredOrderIds(userId, 100)) {
            cancelQuietly(orderId);
        }
    }

    private List<Long> expiredOrderIds(Long userId, int limit) {
        return orderMapper.selectList(Wrappers.<Order>lambdaQuery()
                        .select(Order::getId)
                        .eq(Order::getStatus, OrderStatus.PENDING_PAYMENT.name())
                        .eq(userId != null, Order::getUserId, userId)
                        .isNotNull(Order::getPaymentExpireAt)
                        .le(Order::getPaymentExpireAt, LocalDateTime.now())
                        .orderByAsc(Order::getId)
                        .last("LIMIT " + limit))
                .stream()
                .map(Order::getId)
                .toList();
    }

    private void cancelQuietly(Long orderId) {
        try {
            orderService.cancelExpiredOrder(orderId);
        } catch (RuntimeException exception) {
            log.warn("Failed to cancel expired order {}", orderId, exception);
        }
    }
}
