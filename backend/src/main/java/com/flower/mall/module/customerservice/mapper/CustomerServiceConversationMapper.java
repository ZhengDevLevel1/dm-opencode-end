package com.flower.mall.module.customerservice.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.flower.mall.module.customerservice.entity.CustomerServiceConversation;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

@Mapper
public interface CustomerServiceConversationMapper extends BaseMapper<CustomerServiceConversation> {

    @Select("SELECT * FROM customer_service_conversation WHERE id = #{id} FOR UPDATE")
    CustomerServiceConversation selectByIdForUpdate(@Param("id") Long id);
}
