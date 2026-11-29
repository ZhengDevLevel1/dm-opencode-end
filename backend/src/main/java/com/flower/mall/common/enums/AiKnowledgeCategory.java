package com.flower.mall.common.enums;

import lombok.Getter;

import java.util.Arrays;
import java.util.List;

@Getter
public enum AiKnowledgeCategory {

    FLOWER_MEANING("花语"),
    CARE("养护"),
    ETIQUETTE("礼仪"),
    FESTIVAL("节日"),
    AFTER_SALES("售后");

    private final String label;

    AiKnowledgeCategory(String label) {
        this.label = label;
    }

    public static AiKnowledgeCategory from(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        for (AiKnowledgeCategory category : values()) {
            if (category.label.equals(value.trim())) {
                return category;
            }
        }
        return null;
    }

    public static boolean isValid(String value) {
        return from(value) != null;
    }

    public static List<String> labels() {
        return Arrays.stream(values()).map(AiKnowledgeCategory::getLabel).toList();
    }
}
