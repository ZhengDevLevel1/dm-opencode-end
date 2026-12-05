package com.flower.mall.common.enums;

import lombok.Getter;

@Getter
public enum UserCouponStatus {

    UNCLAIMED("待领取"),
    UNUSED("未使用"),
    USED("已使用"),
    EXPIRED("已过期");

    private final String label;

    UserCouponStatus(String label) {
        this.label = label;
    }
}
