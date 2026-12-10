package com.flower.ai.service;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class FactGuardTest {

    @Test
    void mallPriceNoteFlagsUnknownPriceAndListsRealPrices() {
        RetrievalService.ProductHit product = product("粉色玫瑰花束", "199.00");

        String note = FactGuard.mallPriceNote(
                "这款粉色玫瑰花束只要 ¥99，今天下单还包邮。",
                "送女朋友生日花", List.of(), List.of(product));

        assertThat(note).isNotNull();
        assertThat(note).contains("粉色玫瑰花束", "¥199", "商品卡片", "商品详情页");
    }

    @Test
    void mallPriceNoteAllowsProductPriceAndUserBudget() {
        RetrievalService.ProductHit product = product("粉色玫瑰花束", "199.00");

        String note = FactGuard.mallPriceNote(
                "这款粉色玫瑰花束 199 元，200 元预算刚好。",
                "预算200元，送女朋友", List.of(), List.of(product));

        assertThat(note).isNull();
    }

    @Test
    void mallPriceNoteFlagsInventedDiscount() {
        RetrievalService.ProductHit product = product("粉色玫瑰花束", "199.00");

        String note = FactGuard.mallPriceNote(
                "原价 299 元，今天只要 199 元。",
                "送女朋友生日花", List.of(), List.of(product));

        assertThat(note).isNotNull();
        assertThat(note).contains("商品详情页");
    }

    @Test
    void mallPriceNoteFlagsContextPriceWithoutUnit() {
        RetrievalService.ProductHit product = product("粉色玫瑰花束", "199.00");

        String note = FactGuard.mallPriceNote(
                "活动价 99，售价 199。",
                "送女朋友生日花", List.of(), List.of(product));

        assertThat(note).isNotNull();
        assertThat(note).contains("商品卡片");
    }

    @Test
    void merchantDataNoteFlagsUnknownAmount() {
        String note = FactGuard.merchantDataNote(
                "今日销售额 ¥9999.00，订单 3 笔。",
                "今天生意怎么样", List.of(),
                Map.of("overview", Map.of(
                        "todaySales", new BigDecimal("845.00"),
                        "todayOrders", 5)),
                null);

        assertThat(note).isNotNull();
        assertThat(note).contains("管理后台统计页", "商品确认卡");
    }

    @Test
    void merchantDataNoteAllowsBusinessDataAndUserPrice() {
        Map<String, Object> businessData = Map.of("overview", Map.of(
                "todaySales", new BigDecimal("845.00"),
                "todayOrders", 5));

        String allowed = FactGuard.merchantDataNote(
                "今日销售额 ¥845.00，订单 5 笔。",
                "今天生意怎么样", List.of(), businessData, null);
        String userPrice = FactGuard.merchantDataNote(
                "售价 199 元。",
                "上架一个售价199元的商品", List.of(), businessData, null);

        assertThat(allowed).isNull();
        assertThat(userPrice).isNull();
    }

    private static RetrievalService.ProductHit product(String name, String price) {
        return new RetrievalService.ProductHit(
                1L, name, "玫瑰", new BigDecimal(price),
                10, new BigDecimal("4.8"), 0.9, "");
    }
}
