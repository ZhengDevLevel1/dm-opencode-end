package com.flower.mall.module.stats.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StaffCompletionVO {

    private Long staffId;
    private String staffName;
    private long completedOrders;
    private long selfSignedOrders;
    private long adminSignedOrders;
}
