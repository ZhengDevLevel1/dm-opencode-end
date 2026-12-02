package com.flower.mall.module.stats.dto;

import lombok.Data;

@Data
public class StaffCompletionRow {

    private Long staffId;
    private String staffName;
    private long completedOrders;
    private long selfSignedOrders;
    private long adminSignedOrders;
}
