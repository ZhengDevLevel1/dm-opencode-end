package com.flower.mall.module.menu.enums;

import lombok.Getter;

import java.util.Arrays;
import java.util.Collections;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

@Getter
public enum StaffMenuKey {

    PRODUCTS("staff.products", "商品管理", "维护商品信息、上下架与库存", "/staff/products", "商品运营",
            StaffMenuScope.MAINTAIN, false,
            StaffMenuAction.VIEW, StaffMenuAction.CREATE, StaffMenuAction.UPDATE, StaffMenuAction.DELETE),
    CATALOG("staff.catalog", "花材与包装", "维护花材库与包装色系", "/staff/catalog", "商品运营",
            StaffMenuScope.MAINTAIN, false,
            StaffMenuAction.VIEW, StaffMenuAction.CREATE, StaffMenuAction.UPDATE, StaffMenuAction.DELETE),
    TAGS("staff.tags", "标签管理", "维护品类、场景、节日与花语标签及首页展示", "/staff/tags", "商品运营",
            StaffMenuScope.MAINTAIN, false,
            StaffMenuAction.VIEW, StaffMenuAction.CREATE, StaffMenuAction.UPDATE, StaffMenuAction.DELETE),
    METRICS("staff.metrics", "指标配置", "调整价格带与库存分档阈值", "/staff/metrics", "商品运营",
            StaffMenuScope.MAINTAIN, false,
            StaffMenuAction.VIEW, StaffMenuAction.UPDATE),
    ORDERS("staff.orders", "履约工作台", "接单、备花、配送与售后处理", "/staff/orders", "订单与库存",
            StaffMenuScope.MAINTAIN, false,
            StaffMenuAction.VIEW, StaffMenuAction.CREATE),
    INVENTORY("staff.inventory", "库存管理", "查看库存流水并调整库存", "/staff/inventory", "订单与库存",
            StaffMenuScope.MAINTAIN, false,
            StaffMenuAction.VIEW, StaffMenuAction.CREATE),
    SERVICE("staff.service", "客服接待", "共享接待客户商品与订单咨询", "/staff/service", "客户经营",
            StaffMenuScope.MAINTAIN, false,
            StaffMenuAction.VIEW, StaffMenuAction.CREATE, StaffMenuAction.EXECUTE),
    INSIGHTS("staff.insights", "客户洞察", "在线、浏览、收藏与评价", "/staff/insights", "客户经营",
            StaffMenuScope.READ_ONLY, false,
            StaffMenuAction.VIEW),
    COUPONS("staff.coupons", "优惠券发放", "每日、节日与新客优惠券", "/staff/coupons", "客户经营",
            StaffMenuScope.FULL, false,
            StaffMenuAction.VIEW, StaffMenuAction.CREATE, StaffMenuAction.DELETE),
    STORE("staff.store", "我的门店", "查看绑定门店、地址与配送范围", "/staff/store", "门店",
            StaffMenuScope.READ_ONLY, true,
            StaffMenuAction.VIEW),
    AI("staff.ai", "AI 履约助手", "养护、打包与配送处理", "/staff/ai", "门店",
            StaffMenuScope.FULL, true,
            StaffMenuAction.VIEW, StaffMenuAction.CREATE, StaffMenuAction.UPDATE,
            StaffMenuAction.DELETE, StaffMenuAction.EXECUTE);

    private final String key;
    private final String label;
    private final String description;
    private final String path;
    private final String group;
    private final StaffMenuScope defaultScope;
    private final boolean required;
    private final Set<StaffMenuAction> availableActions;
    private final StaffMenuScope maxScope;

    StaffMenuKey(String key, String label, String description, String path, String group,
                 StaffMenuScope defaultScope, boolean required, StaffMenuAction... availableActions) {
        this.key = key;
        this.label = label;
        this.description = description;
        this.path = path;
        this.group = group;
        this.defaultScope = defaultScope;
        this.required = required;
        EnumSet<StaffMenuAction> actions = EnumSet.noneOf(StaffMenuAction.class);
        actions.addAll(Arrays.asList(availableActions));
        this.availableActions = Collections.unmodifiableSet(actions);
        this.maxScope = actions.contains(StaffMenuAction.DELETE)
                ? StaffMenuScope.FULL
                : actions.stream().anyMatch(action -> action != StaffMenuAction.VIEW)
                        ? StaffMenuScope.MAINTAIN
                        : StaffMenuScope.READ_ONLY;
    }

    public List<String> actionNames(StaffMenuScope scope) {
        return scope.getActions().stream()
                .filter(availableActions::contains)
                .map(Enum::name)
                .sorted()
                .toList();
    }

    public List<String> availableActionNames() {
        return availableActions.stream().map(Enum::name).sorted().toList();
    }

    public StaffMenuScope clampScope(StaffMenuScope scope) {
        if (scope == null) {
            return defaultScope;
        }
        return scope.ordinal() > maxScope.ordinal() ? maxScope : scope;
    }

    public static StaffMenuKey fromKey(String key) {
        if (key == null) {
            return null;
        }
        for (StaffMenuKey menu : values()) {
            if (menu.key.equals(key)) {
                return menu;
            }
        }
        return null;
    }
}
