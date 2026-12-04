package com.flower.mall.module.coupon.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.module.coupon.dto.CustomerCouponVO;
import com.flower.mall.module.coupon.service.CouponService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@Tag(name = "优惠券")
@RestController
@RequestMapping("/api/coupons")
@RequiredArgsConstructor
public class CouponController {

    private final CouponService couponService;

    @Operation(summary = "我的可用优惠券")
    @GetMapping("/my")
    public ApiResponse<List<CustomerCouponVO>> my() {
        if (!SecurityUtils.hasRole(com.flower.mall.common.enums.UserRole.CUSTOMER)) {
            throw com.flower.mall.common.exception.BusinessException.of(
                    com.flower.mall.common.exception.ErrorCode.FORBIDDEN);
        }
        return ApiResponse.ok(couponService.listAvailableForUser(SecurityUtils.currentUserId()));
    }
}
