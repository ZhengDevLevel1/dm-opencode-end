package com.flower.mall.module.feedback.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

@Data
public class FeedbackStatusRequest {

    @NotBlank(message = "反馈状态不能为空")
    @Pattern(regexp = "PENDING|HANDLED", message = "反馈状态不合法")
    private String status;
}
