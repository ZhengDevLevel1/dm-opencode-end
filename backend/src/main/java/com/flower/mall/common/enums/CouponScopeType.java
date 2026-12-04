package com.flower.mall.common.enums;

import lombok.Getter;

@Getter
public enum CouponScopeType {

    ALL("全场可用"),
    PRODUCT("指定商品");

    private final String label;

    CouponScopeType(String label) {
        this.label = label;
    }
}
