package com.flower.mall.module.activity.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.module.activity.dto.ActivityEndRequest;
import com.flower.mall.module.activity.dto.ActivityEventRequest;
import com.flower.mall.module.activity.dto.ActivityHeartbeatRequest;
import com.flower.mall.module.activity.dto.ActivityHeartbeatVO;
import com.flower.mall.module.activity.service.CustomerActivityService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "客户在线行为")
@RestController
@RequestMapping("/api/customer-activity")
@RequiredArgsConstructor
public class CustomerActivityController {

    private final CustomerActivityService customerActivityService;

    @Operation(summary = "在线心跳")
    @PostMapping("/heartbeat")
    public ApiResponse<ActivityHeartbeatVO> heartbeat(
            @RequestBody(required = false) ActivityHeartbeatRequest request) {
        return ApiResponse.ok(customerActivityService.heartbeat(
                request == null ? null : request.getSessionKey()));
    }

    @Operation(summary = "上报商品浏览或点击")
    @PostMapping("/events")
    public ApiResponse<ActivityHeartbeatVO> event(@Valid @RequestBody ActivityEventRequest request) {
        return ApiResponse.ok(customerActivityService.recordEvent(request));
    }

    @Operation(summary = "结束在线会话")
    @PostMapping("/end")
    public ApiResponse<Void> end(@RequestBody(required = false) ActivityEndRequest request) {
        customerActivityService.end(request == null ? null : request.getSessionKey());
        return ApiResponse.ok();
    }
}
