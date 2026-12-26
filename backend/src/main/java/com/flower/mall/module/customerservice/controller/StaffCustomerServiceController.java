package com.flower.mall.module.customerservice.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.common.enums.UserRole;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.module.customerservice.dto.ServiceConversationDetailVO;
import com.flower.mall.module.customerservice.dto.ServiceConversationVO;
import com.flower.mall.module.customerservice.dto.ServiceMessageRequest;
import com.flower.mall.module.customerservice.service.CustomerServiceService;
import com.flower.mall.module.menu.enums.StaffMenuAction;
import com.flower.mall.module.menu.enums.StaffMenuKey;
import com.flower.mall.module.menu.security.RequireStaffMenu;
import com.flower.mall.security.AuthUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@Tag(name = "店员-客服接待")
@RestController
@RequestMapping("/api/staff/service")
@RequireStaffMenu(StaffMenuKey.SERVICE)
@RequiredArgsConstructor
public class StaffCustomerServiceController {

    private final CustomerServiceService customerServiceService;

    @Operation(summary = "查询客服会话列表")
    @GetMapping("/conversations")
    public ApiResponse<List<ServiceConversationVO>> conversations(
            @RequestParam(required = false) String keyword) {
        return ApiResponse.ok(customerServiceService.staffList(
                SecurityUtils.currentUserId(), keyword));
    }

    @Operation(summary = "锁定客服会话")
    @PostMapping("/conversations/{id}/lock")
    public ApiResponse<ServiceConversationDetailVO> lock(@PathVariable Long id) {
        return ApiResponse.ok(customerServiceService.lock(id, SecurityUtils.currentUser()));
    }

    @Operation(summary = "上报客服会话心跳")
    @PostMapping("/conversations/{id}/heartbeat")
    public ApiResponse<ServiceConversationDetailVO> heartbeat(@PathVariable Long id) {
        return ApiResponse.ok(customerServiceService.heartbeat(
                id, SecurityUtils.currentUserId()));
    }

    @Operation(summary = "释放客服会话锁")
    @DeleteMapping("/conversations/{id}/lock")
    @RequireStaffMenu(value = StaffMenuKey.SERVICE, action = StaffMenuAction.EXECUTE)
    public ApiResponse<Void> unlock(@PathVariable Long id) {
        customerServiceService.unlock(id, SecurityUtils.currentUserId());
        return ApiResponse.ok();
    }

    @Operation(summary = "查询客服会话详情")
    @GetMapping("/conversations/{id}")
    public ApiResponse<ServiceConversationDetailVO> detail(@PathVariable Long id) {
        return ApiResponse.ok(customerServiceService.staffDetail(
                id, SecurityUtils.currentUserId()));
    }

    @Operation(summary = "只读查看客服会话")
    @GetMapping("/conversations/{id}/view")
    public ApiResponse<ServiceConversationDetailVO> view(@PathVariable Long id) {
        return ApiResponse.ok(customerServiceService.staffView(
                id, SecurityUtils.currentUserId()));
    }

    @Operation(summary = "接管客服会话")
    @PostMapping("/conversations/{id}/takeover")
    public ApiResponse<ServiceConversationDetailVO> takeover(@PathVariable Long id) {
        if (!SecurityUtils.hasRole(UserRole.ADMIN)) {
            throw BusinessException.of(ErrorCode.FORBIDDEN);
        }
        return ApiResponse.ok(customerServiceService.takeover(
                id, SecurityUtils.currentUser()));
    }

    @Operation(summary = "回复客服会话")
    @PostMapping("/conversations/{id}/messages")
    public ApiResponse<ServiceConversationDetailVO> sendMessage(
            @PathVariable Long id,
            @Valid @RequestBody ServiceMessageRequest request) {
        AuthUser staff = SecurityUtils.currentUser();
        return ApiResponse.ok(customerServiceService.sendStaffMessage(
                id, staff, request));
    }
}
