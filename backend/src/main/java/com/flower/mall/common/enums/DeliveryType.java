package com.flower.mall.common.enums;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Getter
@RequiredArgsConstructor
public enum DeliveryType {

    DELIVERY("同城配送"),
    EXPRESS("快递配送");

    private final String label;
}
