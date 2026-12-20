package com.flower.mall.module.menu.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.common.api.PageResult;
import com.flower.mall.module.log.annotation.OperationLogRecord;
import com.flower.mall.module.log.entity.OperationLog;
import com.flower.mall.module.menu.dto.StaffMenuConfigRequest;
import com.flower.mall.module.menu.dto.StaffMenuUserVO;
import com.flower.mall.module.menu.service.StaffMenuActivityService;
import com.flower.mall.module.menu.service.StaffMenuService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@Tag(name = "店员菜单管理")
@RestController
@RequestMapping("/api/admin/staff-menus")
@RequiredArgsConstructor
public class AdminStaffMenuController {

    private final StaffMenuService staffMenuService;
    private final StaffMenuActivityService staffMenuActivityService;

    @Operation(summary = "店员列表与菜单配置")
    @GetMapping
    public ApiResponse<List<StaffMenuUserVO>> list() {
        return ApiResponse.ok(staffMenuService.listStaff());
    }

    @Operation(summary = "分页查询店员菜单权限活动日志")
    @GetMapping("/activity")
    public ApiResponse<PageResult<OperationLog>> activity(
            @RequestParam(defaultValue = "1") long page,
            @RequestParam(defaultValue = "10") long size,
            @RequestParam(required = false) Long targetUserId) {
        return ApiResponse.ok(staffMenuActivityService.page(page, size, targetUserId));
    }

    @Operation(summary = "导出店员菜单权限活动日志 CSV")
    @GetMapping("/activity/export")
    public void exportActivity(
            @RequestParam(required = false) Long targetUserId,
            HttpServletResponse response) {
        staffMenuActivityService.export(response, targetUserId);
    }

    @Operation(summary = "查询指定店员的菜单配置")
    @GetMapping("/{userId}")
    public ApiResponse<StaffMenuUserVO> detail(@PathVariable Long userId) {
        return ApiResponse.ok(staffMenuService.getStaff(userId));
    }

    @Operation(summary = "保存指定店员的菜单配置")
    @OperationLogRecord(module = StaffMenuActivityService.MODULE, operation = "保存菜单权限", saveParams = true)
    @PutMapping("/{userId}")
    public ApiResponse<StaffMenuUserVO> save(@PathVariable Long userId,
                                             @Valid @RequestBody StaffMenuConfigRequest request) {
        return ApiResponse.ok(staffMenuService.save(userId, request));
    }
}
