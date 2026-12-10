package com.flower.mall.module.activity.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.flower.mall.module.activity.entity.CustomerActivityEvent;
import com.flower.mall.module.recommendation.dto.RecommendationSignalRow;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.time.LocalDateTime;
import java.util.List;

@Mapper
public interface CustomerActivityEventMapper extends BaseMapper<CustomerActivityEvent> {

    @Select("""
            <script>
            SELECT COUNT(*)
            FROM customer_activity_event
            WHERE event_type = #{eventType}
              <if test="start != null">AND created_at &gt;= #{start}</if>
              <if test="end != null">AND created_at &lt; #{end}</if>
            </script>
            """)
    long countByType(@Param("eventType") String eventType,
                     @Param("start") LocalDateTime start,
                     @Param("end") LocalDateTime end);

    @Select("""
            <script>
            SELECT COUNT(DISTINCT user_id)
            FROM customer_activity_event
            WHERE user_id IS NOT NULL
              <if test="start != null">AND created_at &gt;= #{start}</if>
              <if test="end != null">AND created_at &lt; #{end}</if>
            </script>
            """)
    long countDistinctUsers(@Param("start") LocalDateTime start,
                            @Param("end") LocalDateTime end);

    @Select("""
            <script>
            SELECT e.product_id AS product_id,
                   COALESCE(p.name, CONCAT('商品 #', e.product_id)) AS product_name,
                   COUNT(*) AS signal_count
            FROM customer_activity_event e
            LEFT JOIN product p ON p.id = e.product_id
            WHERE e.event_type = #{eventType}
              <if test="start != null">AND e.created_at &gt;= #{start}</if>
              <if test="end != null">AND e.created_at &lt; #{end}</if>
            GROUP BY e.product_id, p.name
            ORDER BY signal_count DESC
            LIMIT #{limit}
            </script>
            """)
    List<RecommendationSignalRow> selectTopProducts(@Param("eventType") String eventType,
                                                    @Param("start") LocalDateTime start,
                                                    @Param("end") LocalDateTime end,
                                                    @Param("limit") int limit);
}
