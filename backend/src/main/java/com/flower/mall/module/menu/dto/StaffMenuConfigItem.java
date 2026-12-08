package com.flower.mall.module.menu.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class StaffMenuConfigItem {

    @NotBlank(message = "菜单标识不能为空")
    private String key;

    @NotNull(message = "菜单开关不能为空")
    private Boolean enabled;

    @NotBlank(message = "菜单范围不能为空")
    private String scope;
}
