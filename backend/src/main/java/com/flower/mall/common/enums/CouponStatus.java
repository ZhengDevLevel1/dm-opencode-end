package com.flower.mall.common.enums;

import lombok.Getter;

@Getter
public enum CouponStatus {

    ENABLED("启用"),
    DISABLED("停用");

    private final String label;

    CouponStatus(String label) {
        this.label = label;
    }
}
