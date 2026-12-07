package com.flower.mall.module.coupon.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Data
public class CouponSaveRequest {

    @NotBlank(message = "优惠券名称不能为空")
    @Size(max = 100, message = "优惠券名称不能超过100个字符")
    private String name;

    @DecimalMin(value = "0.00", message = "使用门槛不能小于0")
    private BigDecimal thresholdAmount;

    @DecimalMin(value = "0.01", message = "优惠金额必须大于0")
    private BigDecimal discountAmount;

    @Pattern(regexp = "ALL|PRODUCT", message = "优惠范围不合法")
    private String scopeType;

    @Pattern(regexp = "ENABLED|DISABLED", message = "优惠券状态不合法")
    private String status;

    @Pattern(regexp = "FIXED|REGISTRATION|FESTIVAL", message = "有效期类型不合法")
    private String validityType;

    private Long festivalId;

    @Min(value = 1, message = "注册后有效天数至少为1天")
    @Max(value = 3650, message = "注册后有效天数不能超过3650天")
    private Integer registrationValidDays;

    private LocalDateTime validFrom;

    private LocalDateTime validTo;

    private List<Long> productIds;
}
