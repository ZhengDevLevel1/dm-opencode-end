package com.flower.mall.module.feedback.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.common.api.PageResult;
import com.flower.mall.module.feedback.dto.FeedbackStatusRequest;
import com.flower.mall.module.feedback.dto.FeedbackVO;
import com.flower.mall.module.feedback.service.FeedbackService;
import com.flower.mall.module.log.annotation.OperationLogRecord;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "管理员-反馈处理")
@RestController
@RequestMapping("/api/admin/feedback")
@RequiredArgsConstructor
public class AdminFeedbackController {

    private final FeedbackService feedbackService;

    @Operation(summary = "查询反馈列表")
    @GetMapping
    public ApiResponse<PageResult<FeedbackVO>> page(
            @RequestParam(defaultValue = "1") long page,
            @RequestParam(defaultValue = "20") long size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String status) {
        return ApiResponse.ok(feedbackService.page(page, size, keyword, status));
    }

    @Operation(summary = "更新反馈状态")
    @PutMapping("/{id}/status")
    @OperationLogRecord(module = "用户反馈", operation = "更新反馈状态")
    public ApiResponse<FeedbackVO> updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody FeedbackStatusRequest request) {
        return ApiResponse.ok(feedbackService.updateStatus(id, request));
    }

    @Operation(summary = "删除反馈")
    @DeleteMapping("/{id}")
    @OperationLogRecord(module = "用户反馈", operation = "删除反馈")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        feedbackService.delete(id);
        return ApiResponse.ok();
    }
}
