package com.flower.mall.module.coupon.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.flower.mall.module.coupon.dto.CouponQuantityStat;
import com.flower.mall.module.coupon.entity.UserCoupon;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

@Mapper
public interface UserCouponMapper extends BaseMapper<UserCoupon> {

    @Select({
            "<script>",
            "SELECT coupon_id AS couponId, COUNT(*) AS totalQuantity,",
            "COALESCE(SUM(CASE WHEN status = 'UNCLAIMED' THEN 1 ELSE 0 END), 0) AS remainingQuantity",
            "FROM user_coupon WHERE coupon_id IN",
            "<foreach collection='couponIds' item='couponId' open='(' separator=',' close=')'>#{couponId}</foreach>",
            "GROUP BY coupon_id",
            "</script>"
    })
    List<CouponQuantityStat> selectQuantityStats(@Param("couponIds") List<Long> couponIds);
}
