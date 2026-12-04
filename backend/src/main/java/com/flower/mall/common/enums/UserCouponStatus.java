package com.flower.mall.common.enums;

import lombok.Getter;

@Getter
public enum UserCouponStatus {

    UNUSED("未使用"),
    USED("已使用");

    private final String label;

    UserCouponStatus(String label) {
        this.label = label;
    }
}
