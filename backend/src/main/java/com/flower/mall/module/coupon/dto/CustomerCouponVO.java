package com.flower.mall.module.coupon.dto;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
public class CustomerCouponVO {

    private Long id;
    private Long couponId;
    private String name;
    private BigDecimal thresholdAmount;
    private BigDecimal discountAmount;
    private String scopeType;
    private String scopeTypeLabel;
    private String status;
    private String statusLabel;
    private LocalDateTime validFrom;
    private LocalDateTime validTo;
    private LocalDateTime claimExpireAt;
    private LocalDateTime claimedAt;
    private String sourceType;
    private Long distributionId;
    private boolean claimable;
    private long totalQuantity;
    private long remainingQuantity;
    private List<Long> productIds;
    private List<String> productNames;
    private Long sourceOrderId;
    private LocalDateTime issuedAt;
}
