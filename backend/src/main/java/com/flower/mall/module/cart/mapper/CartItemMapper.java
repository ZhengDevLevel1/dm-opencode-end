package com.flower.mall.module.cart.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.flower.mall.module.cart.entity.CartItem;
import com.flower.mall.module.insights.dto.UserMetricCountRow;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;

import java.util.List;

@Mapper
public interface CartItemMapper extends BaseMapper<CartItem> {

    @Select("SELECT COUNT(*) FROM cart_item")
    long countItems();

    @Select("SELECT COALESCE(SUM(quantity), 0) FROM cart_item")
    long sumQuantity();

    @Select("SELECT user_id, COALESCE(SUM(quantity), 0) AS metric_count "
            + "FROM cart_item GROUP BY user_id")
    List<UserMetricCountRow> sumQuantityByUser();
}
