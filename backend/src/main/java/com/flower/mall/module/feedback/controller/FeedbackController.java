package com.flower.mall.module.feedback.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.module.feedback.dto.FeedbackCreateRequest;
import com.flower.mall.module.feedback.dto.FeedbackVO;
import com.flower.mall.module.feedback.service.FeedbackService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "顾客-意见反馈")
@RestController
@RequestMapping("/api/customer/feedback")
@RequiredArgsConstructor
public class FeedbackController {

    private final FeedbackService feedbackService;

    @Operation(summary = "提交反馈")
    @PostMapping
    public ApiResponse<FeedbackVO> submit(@Valid @RequestBody FeedbackCreateRequest request) {
        return ApiResponse.ok(feedbackService.submit(request));
    }
}
