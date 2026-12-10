package com.flower.mall.common.enums;

import lombok.Getter;

import java.util.Arrays;
import java.util.List;

@Getter
public enum AiKnowledgeCategory {

    FLOWER_SELECTION("选花搭配"),
    ORDER_SERVICE("订单服务"),
    DELIVERY_SIGNING("配送签收"),
    MATERIAL_ACCEPTANCE("花材验收"),
    PRODUCTION_PACKING("制作打包"),
    EXCEPTION_HANDLING("异常处理"),
    PRODUCT_OPERATIONS("商品运营"),
    FLOWER_MATERIAL("花材知识"),
    BUSINESS_ANALYSIS("经营分析"),
    COMPLIANCE_COPY("合规话术");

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
