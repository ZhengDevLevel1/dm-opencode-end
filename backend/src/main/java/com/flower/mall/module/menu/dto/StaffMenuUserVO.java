package com.flower.mall.module.menu.dto;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
public class StaffMenuUserVO {

    private Long userId;
    private String username;
    private String nickname;
    private String avatarUrl;
    private Long storeId;
    private String storeName;
    private List<StaffMenuVO> menus;
    private LocalDateTime updatedAt;
}
