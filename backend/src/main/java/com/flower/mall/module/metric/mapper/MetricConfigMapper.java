package com.flower.mall.module.metric.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.flower.mall.module.metric.dto.MetricDistributionVO;
import com.flower.mall.module.metric.entity.MetricConfig;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.math.BigDecimal;

@Mapper
public interface MetricConfigMapper extends BaseMapper<MetricConfig> {

    @Select("""
            SELECT COUNT(*) AS totalProducts,
                   COUNT(CASE WHEN price < #{priceMid} THEN 1 END) AS priceLow,
                   COUNT(CASE WHEN price >= #{priceMid} AND price < #{priceHigh} THEN 1 END) AS priceMid,
                   COUNT(CASE WHEN price >= #{priceHigh} THEN 1 END) AS priceHigh,
                   COUNT(CASE WHEN stock < #{stockLow} THEN 1 END) AS stockLow,
                   COUNT(CASE WHEN stock >= #{stockLow} AND stock < #{stockHigh} THEN 1 END) AS stockSufficient,
                   COUNT(CASE WHEN stock >= #{stockHigh} THEN 1 END) AS stockOverstock
            FROM product
            WHERE deleted_at IS NULL
            """)
    MetricDistributionVO distribution(@Param("priceMid") BigDecimal priceMid,
                                      @Param("priceHigh") BigDecimal priceHigh,
                                      @Param("stockLow") int stockLow,
                                      @Param("stockHigh") int stockHigh);
}
