package com.flower.mall.common.enums;

import lombok.Getter;

@Getter
public enum ActivityEventType {

    VIEW_PRODUCT("浏览商品"),
    CLICK_PRODUCT("点击商品");

    private final String label;

    ActivityEventType(String label) {
        this.label = label;
    }
}
