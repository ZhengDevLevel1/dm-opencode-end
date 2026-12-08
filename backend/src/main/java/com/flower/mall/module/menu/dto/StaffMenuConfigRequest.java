package com.flower.mall.module.menu.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import lombok.Data;

import java.util.List;

@Data
public class StaffMenuConfigRequest {

    @Valid
    @NotEmpty(message = "菜单配置不能为空")
    private List<StaffMenuConfigItem> menus;
}
