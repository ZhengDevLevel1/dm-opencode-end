package com.flower.mall.module.customerservice.dto;

import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class ServiceMessageRequest {

    @Size(max = 1000, message = "消息内容不能超过1000字")
    private String content;

    @Size(max = 500, message = "图片地址不能超过500字")
    private String imageUrl;
}
