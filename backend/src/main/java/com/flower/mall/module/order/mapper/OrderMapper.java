package com.flower.mall.module.order.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.flower.mall.module.order.entity.Order;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

@Mapper
public interface OrderMapper extends BaseMapper<Order> {

    @Select("SELECT * FROM shop_order WHERE id = #{id} AND deleted_at IS NULL FOR UPDATE")
    Order selectByIdForUpdate(@Param("id") Long id);

    @Select("SELECT * FROM shop_order WHERE id = #{id} AND user_id = #{userId} AND deleted_at IS NULL FOR UPDATE")
    Order selectOwnedByIdForUpdate(@Param("id") Long id, @Param("userId") Long userId);
}
