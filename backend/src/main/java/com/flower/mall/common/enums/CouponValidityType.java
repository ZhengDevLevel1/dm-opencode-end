package com.flower.mall.common.enums;

import lombok.Getter;

@Getter
public enum CouponValidityType {

    FIXED("固定时间"),
    REGISTRATION("用户注册后"),
    FESTIVAL("特定节日");

    private final String label;

    CouponValidityType(String label) {
        this.label = label;
    }
}
