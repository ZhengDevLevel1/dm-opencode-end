package com.flower.mall.module.coupon.dto;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
public class CouponDistributionVO {

    private Long id;
    private Long couponId;
    private String couponName;
    private String couponScopeType;
    private String couponScopeTypeLabel;
    private BigDecimal thresholdAmount;
    private BigDecimal discountAmount;
    private LocalDateTime validFrom;
    private LocalDateTime validTo;
    private String title;
    private String audienceType;
    private String audienceTypeLabel;
    private List<CouponDistributionUserVO> specifiedUsers;
    private Integer claimExpireMinutes;
    private Integer quantity;
    private String remark;
    private Long createdBy;
    private String createdByName;
    private LocalDateTime createdAt;
    private long recipientCount;
    private long issuedCount;
    private long claimedCount;
    private long usedCount;
}
