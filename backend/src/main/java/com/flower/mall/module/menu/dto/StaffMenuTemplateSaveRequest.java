package com.flower.mall.module.menu.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

@Data
public class StaffMenuTemplateSaveRequest {

    @NotBlank(message = "模板名称不能为空")
    @Size(max = 30, message = "模板名称不能超过 30 个字符")
    private String name;

    @Size(max = 200, message = "模板说明不能超过 200 个字符")
    private String description;

    @NotBlank(message = "模板图标不能为空")
    @Size(max = 30, message = "模板图标不合法")
    private String icon;

    @NotBlank(message = "模板色调不能为空")
    @Size(max = 20, message = "模板色调不合法")
    private String tone;

    @Valid
    @NotEmpty(message = "菜单配置不能为空")
    private List<StaffMenuConfigItem> menus;
}
