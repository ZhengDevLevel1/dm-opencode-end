package com.flower.mall.module.cart.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.flower.mall.module.cart.entity.CartItem;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;

@Mapper
public interface CartItemMapper extends BaseMapper<CartItem> {

    @Select("SELECT COUNT(*) FROM cart_item")
    long countItems();

    @Select("SELECT COALESCE(SUM(quantity), 0) FROM cart_item")
    long sumQuantity();
}
