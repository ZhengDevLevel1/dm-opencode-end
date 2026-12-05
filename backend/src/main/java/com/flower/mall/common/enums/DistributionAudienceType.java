package com.flower.mall.common.enums;

import lombok.Getter;

@Getter
public enum DistributionAudienceType {

    ALL("全部用户"),
    NEW("新注册用户"),
    SPECIFIED("指定用户");

    private final String label;

    DistributionAudienceType(String label) {
        this.label = label;
    }
}
