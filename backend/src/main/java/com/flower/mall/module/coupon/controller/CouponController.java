package com.flower.mall.module.coupon.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.common.enums.UserRole;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.module.coupon.dto.CustomerCouponVO;
import com.flower.mall.module.coupon.service.CouponService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@Tag(name = "顾客-优惠券")
@RestController
@RequestMapping("/api/customer/coupons")
@RequiredArgsConstructor
public class CouponController {

    private final CouponService couponService;

    @Operation(summary = "查询可用优惠券")
    @GetMapping("/my")
    public ApiResponse<List<CustomerCouponVO>> my() {
        requireCouponAccess();
        return ApiResponse.ok(couponService.listAvailableForUser(SecurityUtils.currentUserId()));
    }

    @Operation(summary = "查询全部优惠券")
    @GetMapping("/my/all")
    public ApiResponse<List<CustomerCouponVO>> myAll() {
        requireCouponAccess();
        return ApiResponse.ok(couponService.listAllForUser(SecurityUtils.currentUserId()));
    }

    @Operation(summary = "查询待领取优惠券")
    @GetMapping("/claimable")
    public ApiResponse<List<CustomerCouponVO>> claimable() {
        requireCouponAccess();
        return ApiResponse.ok(couponService.listClaimableForUser(SecurityUtils.currentUserId()));
    }

    @Operation(summary = "领取优惠券")
    @PostMapping("/{id}/claim")
    public ApiResponse<CustomerCouponVO> claim(@PathVariable Long id) {
        requireCouponAccess();
        return ApiResponse.ok(couponService.claim(SecurityUtils.currentUserId(), id));
    }

    @Operation(summary = "一键领取优惠券")
    @PostMapping("/claim-all")
    public ApiResponse<List<CustomerCouponVO>> claimAll() {
        requireCouponAccess();
        return ApiResponse.ok(couponService.claimAll(SecurityUtils.currentUserId()));
    }

    private void requireCouponAccess() {
        if (!SecurityUtils.hasRole(UserRole.CUSTOMER) && !SecurityUtils.hasRole(UserRole.STAFF)
                && !SecurityUtils.hasRole(UserRole.ADMIN)) {
            throw BusinessException.of(ErrorCode.FORBIDDEN);
        }
    }
}
