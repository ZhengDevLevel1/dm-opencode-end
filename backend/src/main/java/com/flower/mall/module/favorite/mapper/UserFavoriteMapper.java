package com.flower.mall.module.favorite.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.flower.mall.module.favorite.entity.UserFavorite;
import com.flower.mall.module.insights.dto.UserMetricCountRow;
import com.flower.mall.module.recommendation.dto.RecommendationSignalRow;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.time.LocalDateTime;
import java.util.List;

@Mapper
public interface UserFavoriteMapper extends BaseMapper<UserFavorite> {

    @Select("SELECT user_id, COUNT(*) AS metric_count FROM user_favorite GROUP BY user_id")
    List<UserMetricCountRow> countByUser();

    @Select("""
            <script>
            SELECT COUNT(*)
            FROM user_favorite
            WHERE 1 = 1
              <if test="start != null">AND created_at &gt;= #{start}</if>
              <if test="end != null">AND created_at &lt; #{end}</if>
            </script>
            """)
    long countCreatedBetween(@Param("start") LocalDateTime start,
                             @Param("end") LocalDateTime end);

    @Select("""
            <script>
            SELECT f.product_id AS product_id,
                   COALESCE(p.name, CONCAT('商品 #', f.product_id)) AS product_name,
                   COUNT(*) AS signal_count
            FROM user_favorite f
            LEFT JOIN product p ON p.id = f.product_id
            WHERE 1 = 1
              <if test="start != null">AND f.created_at &gt;= #{start}</if>
              <if test="end != null">AND f.created_at &lt; #{end}</if>
            GROUP BY f.product_id, p.name
            ORDER BY signal_count DESC
            LIMIT #{limit}
            </script>
            """)
    List<RecommendationSignalRow> selectTopProducts(@Param("start") LocalDateTime start,
                                                    @Param("end") LocalDateTime end,
                                                    @Param("limit") int limit);
}
