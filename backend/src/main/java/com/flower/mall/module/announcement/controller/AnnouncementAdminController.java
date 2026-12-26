package com.flower.mall.module.announcement.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.module.announcement.dto.AnnouncementRequest;
import com.flower.mall.module.announcement.dto.AnnouncementVO;
import com.flower.mall.module.announcement.service.AnnouncementService;
import com.flower.mall.module.log.annotation.OperationLogRecord;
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

@Tag(name = "管理员-公告管理")
@RestController
@RequestMapping("/api/admin/announcements")
@RequiredArgsConstructor
public class AnnouncementAdminController {

    private final AnnouncementService announcementService;

    @Operation(summary = "查询公告列表")
    @GetMapping
    public ApiResponse<List<AnnouncementVO>> list() {
        return ApiResponse.ok(announcementService.listAll());
    }

    @Operation(summary = "新增公告")
    @PostMapping
    @OperationLogRecord(module = "首页公告", operation = "新建公告")
    public ApiResponse<AnnouncementVO> create(@Valid @RequestBody AnnouncementRequest request) {
        return ApiResponse.ok(announcementService.create(request));
    }

    @Operation(summary = "更新公告")
    @PutMapping("/{id}")
    @OperationLogRecord(module = "首页公告", operation = "更新公告")
    public ApiResponse<AnnouncementVO> update(
            @PathVariable Long id,
            @Valid @RequestBody AnnouncementRequest request) {
        return ApiResponse.ok(announcementService.update(id, request));
    }

    @Operation(summary = "删除公告")
    @DeleteMapping("/{id}")
    @OperationLogRecord(module = "首页公告", operation = "删除公告")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        announcementService.delete(id);
        return ApiResponse.ok();
    }
}
