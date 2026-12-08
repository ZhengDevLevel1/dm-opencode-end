package com.flower.mall.module.menu.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@TableName("staff_user_menu_config")
public class StaffUserMenuConfig {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long userId;

    private String menuKey;

    private Integer enabled;

    private String scope;

    private Long updatedBy;

    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;
}
