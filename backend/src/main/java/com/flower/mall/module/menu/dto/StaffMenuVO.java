package com.flower.mall.module.menu.dto;

import lombok.Builder;
import lombok.Data;

import java.util.List;

@Data
@Builder
public class StaffMenuVO {

    private String key;
    private String label;
    private String description;
    private String path;
    private String group;
    private String scope;
    private String scopeLabel;
    private String defaultScope;
    private String maxScope;
    private boolean enabled;
    private boolean required;
    private List<String> actions;
    private List<String> availableActions;
}
