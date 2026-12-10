package com.flower.mall.module.ai.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class AiWeightAdviceRequest {

    @NotBlank(message = "推荐场景不能为空")
    private String scene = "home";

    @Min(value = 1, message = "观察窗口至少 1 天")
    @Max(value = 90, message = "观察窗口最多 90 天")
    private Integer days = 30;
}
