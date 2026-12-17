package com.flower.mall.module.retention.entity;

import com.baomidou.mybatisplus.annotation.FieldFill;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@TableName("retention_setting")
public class RetentionSetting {

    @TableId(value = "id", type = IdType.INPUT)
    private Integer id;

    private String cleanupCron;

    private Boolean autoCleanupEnabled;

    private String autoTables;

    private Integer operationLogDays;

    private Integer staffMenuOperationLogDays;

    private Integer aiCallLogDays;

    private Integer recommendationLogDays;

    private Integer customerActivityDays;

    private Integer customerOnlineSessionDays;

    private Integer couponDistributionDays;

    @TableField(fill = FieldFill.INSERT_UPDATE)
    private LocalDateTime updatedAt;
}
