package com.flower.mall.module.coupon.dto;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.util.List;

@Data
@Builder
public class CouponStatsVO {

    private long issuedCount;
    private long claimedCount;
    private long usedCount;
    private long expiredCount;
    private BigDecimal claimRate;
    private BigDecimal useRate;
    private List<Item> items;

    @Data
    @Builder
    public static class Item {

        private Long couponId;
        private String name;
        private String status;
        private String statusLabel;
        private long issuedCount;
        private long claimedCount;
        private long usedCount;
        private long expiredCount;
        private BigDecimal claimRate;
        private BigDecimal useRate;
    }
}
