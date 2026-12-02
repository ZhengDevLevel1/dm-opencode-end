package com.flower.mall.module.customerservice.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.module.customerservice.dto.ServiceContextRequest;
import com.flower.mall.module.customerservice.dto.ServiceConversationDetailVO;
import com.flower.mall.module.customerservice.dto.ServiceMessageRequest;
import com.flower.mall.module.customerservice.service.CustomerServiceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "客服咨询")
@RestController
@RequestMapping("/api/service")
@RequiredArgsConstructor
public class CustomerServiceController {

    private final CustomerServiceService customerServiceService;

    @Operation(summary = "获取我的客服会话")
    @GetMapping("/conversation")
    public ApiResponse<ServiceConversationDetailVO> conversation() {
        return ApiResponse.ok(customerServiceService.customerDetail(SecurityUtils.currentUserId()));
    }

    @Operation(summary = "我的客服未读消息数")
    @GetMapping("/unread")
    public ApiResponse<Integer> unread() {
        return ApiResponse.ok(customerServiceService.customerUnread(SecurityUtils.currentUserId()));
    }

    @Operation(summary = "清除我的客服会话记录")
    @DeleteMapping("/conversation")
    public ApiResponse<ServiceConversationDetailVO> clearConversation() {
        return ApiResponse.ok(customerServiceService.clearCustomerHistory(SecurityUtils.currentUserId()));
    }

    @Operation(summary = "发送商品或订单咨询")
    @PostMapping("/context")
    public ApiResponse<ServiceConversationDetailVO> context(
            @Valid @RequestBody ServiceContextRequest request) {
        return ApiResponse.ok(customerServiceService.appendContext(SecurityUtils.currentUserId(), request));
    }

    @Operation(summary = "发送客服消息")
    @PostMapping("/messages")
    public ApiResponse<ServiceConversationDetailVO> sendMessage(
            @Valid @RequestBody ServiceMessageRequest request) {
        return ApiResponse.ok(customerServiceService.sendCustomerMessage(
                SecurityUtils.currentUserId(), request.getContent()));
    }
}
