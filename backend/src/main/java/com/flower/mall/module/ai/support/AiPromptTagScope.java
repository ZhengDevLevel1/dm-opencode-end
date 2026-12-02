package com.flower.mall.module.ai.support;

import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;

import java.util.Locale;

public enum AiPromptTagScope {
    MALL("商城 AI 花艺师"),
    FULFILLMENT("履约 AI 助手"),
    MERCHANT("商家 AI 助手");

    private final String label;

    AiPromptTagScope(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    public boolean allows(AiPromptTagCategory category) {
        return this == MALL
                ? category != AiPromptTagCategory.PROMPT
                : category == AiPromptTagCategory.PROMPT;
    }

    public static AiPromptTagScope fromValue(String value) {
        if (value == null || value.isBlank()) {
            return MALL;
        }
        try {
            return valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "助手范围不合法");
        }
    }
}
