package com.flower.mall.module.coupon.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.flower.mall.module.coupon.entity.CouponDistribution;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

@Mapper
public interface CouponDistributionMapper extends BaseMapper<CouponDistribution> {

    @Select("SELECT * FROM coupon_distribution WHERE id = #{id} FOR UPDATE")
    CouponDistribution selectByIdForUpdate(@Param("id") Long id);
}
