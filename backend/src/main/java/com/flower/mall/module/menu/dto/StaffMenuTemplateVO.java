package com.flower.mall.module.menu.dto;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
public class StaffMenuTemplateVO {

    private Long id;
    private String name;
    private String description;
    private String icon;
    private String tone;
    private List<StaffMenuConfigItem> menus;
    private LocalDateTime updatedAt;
}
