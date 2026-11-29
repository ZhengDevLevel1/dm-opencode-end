package com.flower.mall.module.store.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class StoreSaveRequest {

    @NotBlank(message = "店铺名称不能为空")
    @Size(max = 60, message = "店铺名称不能超过60个字符")
    private String name;

    @NotBlank(message = "请输入店铺电话")
    @Size(max = 30, message = "店铺电话不能超过30个字符")
    private String phone;

    @Size(max = 30, message = "省份不能超过30个字符")
    private String province;

    @Size(max = 30, message = "城市不能超过30个字符")
    private String city;

    @Size(max = 30, message = "区县不能超过30个字符")
    private String district;

    @NotBlank(message = "详细地址不能为空")
    @Size(max = 150, message = "详细地址不能超过150个字符")
    private String detailAddress;

    @Size(max = 200, message = "完整地址不能超过200个字符")
    private String formattedAddress;

    @NotNull(message = "请在地图上选择店铺位置")
    @DecimalMin(value = "-180.0", message = "经度不合法")
    @DecimalMax(value = "180.0", message = "经度不合法")
    private BigDecimal longitude;

    @NotNull(message = "请在地图上选择店铺位置")
    @DecimalMin(value = "-90.0", message = "纬度不合法")
    @DecimalMax(value = "90.0", message = "纬度不合法")
    private BigDecimal latitude;

    @DecimalMin(value = "0.5", message = "配送半径不能小于0.5公里")
    @DecimalMax(value = "200.0", message = "配送半径不能超过200公里")
    private BigDecimal deliveryRadiusKm;

    @Min(value = 0, message = "启用状态不合法")
    @Max(value = 1, message = "启用状态不合法")
    private Integer enabled;

    @Min(value = 0, message = "排序不能小于0")
    private Integer sortOrder;
}
