package com.flower.mall.module.coupon.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class CouponFestivalSaveRequest {

    @NotBlank(message = "节日名称不能为空")
    @Size(max = 50, message = "节日名称不能超过50个字符")
    private String name;

    @NotNull(message = "请选择开始月份")
    @Min(value = 1, message = "开始月份不合法")
    @Max(value = 12, message = "开始月份不合法")
    private Integer startMonth;

    @NotNull(message = "请选择开始日期")
    @Min(value = 1, message = "开始日期不合法")
    @Max(value = 31, message = "开始日期不合法")
    private Integer startDay;

    @NotNull(message = "请选择结束月份")
    @Min(value = 1, message = "结束月份不合法")
    @Max(value = 12, message = "结束月份不合法")
    private Integer endMonth;

    @NotNull(message = "请选择结束日期")
    @Min(value = 1, message = "结束日期不合法")
    @Max(value = 31, message = "结束日期不合法")
    private Integer endDay;
}
