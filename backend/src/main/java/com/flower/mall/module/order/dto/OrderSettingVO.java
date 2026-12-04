package com.flower.mall.module.order.dto;

import com.flower.mall.module.order.entity.OrderSetting;
import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Builder
public class OrderSettingVO {

    private Integer paymentTimeoutMinutes;
    private LocalDateTime updatedAt;

    public static OrderSettingVO from(OrderSetting setting) {
        return OrderSettingVO.builder()
                .paymentTimeoutMinutes(setting.getPaymentTimeoutMinutes())
                .updatedAt(setting.getUpdatedAt())
                .build();
    }
}
