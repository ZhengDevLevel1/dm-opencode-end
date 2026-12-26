package com.flower.mall.module.menu.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.module.log.annotation.OperationLogRecord;
import com.flower.mall.module.menu.dto.StaffMenuTemplateSaveRequest;
import com.flower.mall.module.menu.dto.StaffMenuTemplateVO;
import com.flower.mall.module.menu.service.StaffMenuTemplateService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@Tag(name = "管理员-角色模板")
@RestController
@RequestMapping("/api/admin/staff-menu-templates")
@RequiredArgsConstructor
public class AdminStaffMenuTemplateController {

    private final StaffMenuTemplateService templateService;

    @Operation(summary = "查询角色模板列表")
    @GetMapping
    public ApiResponse<List<StaffMenuTemplateVO>> list() {
        return ApiResponse.ok(templateService.list());
    }

    @Operation(summary = "新增角色模板")
    @PostMapping
    @OperationLogRecord(module = "角色模板", operation = "新增角色模板")
    public ApiResponse<StaffMenuTemplateVO> create(
            @Valid @RequestBody StaffMenuTemplateSaveRequest request) {
        return ApiResponse.ok(templateService.create(request));
    }

    @Operation(summary = "更新角色模板")
    @PutMapping("/{id}")
    @OperationLogRecord(module = "角色模板", operation = "编辑角色模板")
    public ApiResponse<StaffMenuTemplateVO> update(
            @PathVariable Long id,
            @Valid @RequestBody StaffMenuTemplateSaveRequest request) {
        return ApiResponse.ok(templateService.update(id, request));
    }

    @Operation(summary = "删除角色模板")
    @DeleteMapping("/{id}")
    @OperationLogRecord(module = "角色模板", operation = "删除角色模板")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        templateService.delete(id);
        return ApiResponse.ok();
    }
}
