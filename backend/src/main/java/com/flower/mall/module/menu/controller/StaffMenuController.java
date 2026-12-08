package com.flower.mall.module.menu.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.module.menu.dto.StaffMenuVO;
import com.flower.mall.module.menu.security.StaffMenuPublic;
import com.flower.mall.module.menu.service.StaffMenuService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@Tag(name = "店员菜单")
@RestController
@RequestMapping("/api/staff/menus")
@RequiredArgsConstructor
public class StaffMenuController {

    private final StaffMenuService staffMenuService;

    @StaffMenuPublic
    @Operation(summary = "获取当前店员可见菜单与操作范围")
    @GetMapping
    public ApiResponse<List<StaffMenuVO>> menus() {
        return ApiResponse.ok(staffMenuService.currentMenus());
    }
}
