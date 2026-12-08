package com.flower.mall.module.menu.enums;

import lombok.Getter;

import java.util.Collections;
import java.util.EnumSet;
import java.util.Set;

@Getter
public enum StaffMenuScope {

    READ_ONLY("只读", EnumSet.of(StaffMenuAction.VIEW)),
    MAINTAIN("可维护", EnumSet.of(
            StaffMenuAction.VIEW,
            StaffMenuAction.CREATE,
            StaffMenuAction.UPDATE,
            StaffMenuAction.EXECUTE)),
    FULL("全部", Collections.unmodifiableSet(EnumSet.of(
            StaffMenuAction.VIEW,
            StaffMenuAction.CREATE,
            StaffMenuAction.UPDATE,
            StaffMenuAction.DELETE,
            StaffMenuAction.EXECUTE)));

    private final String label;
    private final Set<StaffMenuAction> actions;

    StaffMenuScope(String label, Set<StaffMenuAction> actions) {
        this.label = label;
        this.actions = actions;
    }

    public boolean allows(StaffMenuAction action) {
        return actions.contains(action);
    }
}
