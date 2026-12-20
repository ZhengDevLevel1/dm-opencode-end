package com.flower.mall.module.ai.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.flower.mall.module.ai.entity.AiCallLog;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Mapper
public interface AiCallLogMapper extends BaseMapper<AiCallLog> {

    @Select("SELECT COALESCE(SUM(estimated_cost), 0) FROM ai_call_log WHERE created_at >= #{start}")
    BigDecimal sumEstimatedCostSince(@Param("start") LocalDateTime start);
}
