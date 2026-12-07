package com.flower.mall.module.coupon.dto;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
public class CouponVO {

    private Long id;
    private String name;
    private BigDecimal thresholdAmount;
    private BigDecimal discountAmount;
    private String scopeType;
    private String scopeTypeLabel;
    private String status;
    private String statusLabel;
    private String validityType;
    private String validityTypeLabel;
    private Long festivalId;
    private String festivalName;
    private Integer registrationValidDays;
    private LocalDateTime validFrom;
    private LocalDateTime validTo;
    private LocalDateTime effectiveValidFrom;
    private LocalDateTime effectiveValidTo;
    private List<Long> productIds;
    private List<String> productNames;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
