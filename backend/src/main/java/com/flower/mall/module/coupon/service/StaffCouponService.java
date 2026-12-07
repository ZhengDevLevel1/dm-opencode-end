package com.flower.mall.module.coupon.service;

import com.flower.mall.common.enums.CouponStatus;
import com.flower.mall.common.enums.OrderStatus;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.module.coupon.dto.CouponIssueRequest;
import com.flower.mall.module.coupon.dto.CouponVO;
import com.flower.mall.module.coupon.dto.CustomerCouponVO;
import com.flower.mall.module.order.dto.OrderVO;
import com.flower.mall.module.order.service.OrderService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class StaffCouponService {

    private final CouponService couponService;
    private final OrderService orderService;

    public List<CouponVO> options() {
        LocalDateTime now = LocalDateTime.now();
        return couponService.listAll().stream()
                .filter(coupon -> CouponStatus.ENABLED.name().equals(coupon.getStatus()))
                .filter(coupon -> "REGISTRATION".equals(coupon.getValidityType())
                        || coupon.getEffectiveValidTo() == null
                        || coupon.getEffectiveValidTo().isAfter(now))
                .toList();
    }

    public List<CustomerCouponVO> issuedForOrder(Long orderId) {
        orderService.detailForStaff(orderId);
        return couponService.listIssuedForOrder(orderId);
    }

    public long maxDistributionQuantity() {
        return couponService.maxDistributionQuantity();
    }

    public long maxOrderIssueQuantity() {
        return couponService.maxOrderIssueQuantity();
    }

    @Transactional
    public List<CustomerCouponVO> issue(Long orderId, CouponIssueRequest request) {
        OrderVO order = orderService.detailForStaff(orderId);
        if (!OrderStatus.COMPLETED.name().equals(order.getStatus())) {
            throw BusinessException.of(ErrorCode.ORDER_STATE_INVALID, "仅已完成订单可以发放优惠券");
        }
        return couponService.issue(orderId, order.getUserId(), SecurityUtils.currentUserId(),
                request.getCouponId(), request.getQuantity(), request.getClaimExpireMinutes());
    }
}
