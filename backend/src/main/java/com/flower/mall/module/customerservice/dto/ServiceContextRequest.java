package com.flower.mall.module.customerservice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class ServiceContextRequest {

    @NotBlank(message = "咨询类型不能为空")
    private String type;

    private Long productId;
    private Long orderId;

    @Size(max = 60, message = "规格名称过长")
    private String specName;

    @Size(max = 60, message = "包装名称过长")
    private String wrapName;

    private Integer quantity;
}
