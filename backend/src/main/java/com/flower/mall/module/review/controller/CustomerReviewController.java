package com.flower.mall.module.review.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.common.api.PageResult;
import com.flower.mall.module.log.annotation.OperationLogRecord;
import com.flower.mall.module.review.dto.ReviewCreateRequest;
import com.flower.mall.module.review.dto.ReviewVO;
import com.flower.mall.module.review.service.ReviewService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "顾客-我的评价")
@RestController
@RequestMapping("/api/customer/reviews")
@RequiredArgsConstructor
public class CustomerReviewController {

    private final ReviewService reviewService;

    @Operation(summary = "提交商品评价")
    @PostMapping
    @OperationLogRecord(module = "评价", operation = "提交评价")
    public ApiResponse<ReviewVO> create(@Valid @RequestBody ReviewCreateRequest request) {
        return ApiResponse.ok(reviewService.create(request));
    }

    @Operation(summary = "查询我的评价列表")
    @GetMapping("/my")
    public ApiResponse<PageResult<ReviewVO>> mine(
            @RequestParam(defaultValue = "1") long page,
            @RequestParam(defaultValue = "10") long size,
            @RequestParam(required = false) String keyword) {
        return ApiResponse.ok(reviewService.pageMine(page, size, keyword));
    }

    @Operation(summary = "查询未读回复数")
    @GetMapping("/my/unread")
    public ApiResponse<Long> unreadReplies() {
        return ApiResponse.ok(reviewService.countUnreadReplies());
    }

    @Operation(summary = "标记回复已读")
    @PutMapping("/my/read")
    public ApiResponse<Void> markRepliesRead() {
        reviewService.markMyRepliesRead();
        return ApiResponse.ok();
    }
}
