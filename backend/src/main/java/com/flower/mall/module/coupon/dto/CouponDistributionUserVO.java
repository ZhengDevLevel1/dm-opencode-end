package com.flower.mall.module.coupon.dto;

import com.flower.mall.module.user.entity.User;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CouponDistributionUserVO {

    private Long id;
    private String username;
    private String nickname;
    private String phone;

    public static CouponDistributionUserVO from(User user) {
        return CouponDistributionUserVO.builder()
                .id(user.getId())
                .username(user.getUsername())
                .nickname(user.getNickname())
                .phone(user.getPhone())
                .build();
    }
}
