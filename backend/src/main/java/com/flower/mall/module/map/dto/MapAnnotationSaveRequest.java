package com.flower.mall.module.map.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class MapAnnotationSaveRequest {

    @NotBlank(message = "标注名称不能为空")
    @Size(max = 60, message = "标注名称不能超过60个字符")
    private String name;

    @Size(max = 255, message = "标注备注不能超过255个字符")
    private String note;

    @NotNull(message = "经度不能为空")
    @DecimalMin(value = "-180.0", message = "经度不合法")
    @DecimalMax(value = "180.0", message = "经度不合法")
    private BigDecimal longitude;

    @NotNull(message = "纬度不能为空")
    @DecimalMin(value = "-90.0", message = "纬度不合法")
    @DecimalMax(value = "90.0", message = "纬度不合法")
    private BigDecimal latitude;
}
