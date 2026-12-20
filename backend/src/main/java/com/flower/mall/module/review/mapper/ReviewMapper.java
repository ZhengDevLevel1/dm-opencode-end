package com.flower.mall.module.review.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.flower.mall.module.insights.dto.UserMetricCountRow;
import com.flower.mall.module.review.entity.Review;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Mapper
public interface ReviewMapper extends BaseMapper<Review> {

    @Select("SELECT user_id, COUNT(*) AS metric_count FROM review GROUP BY user_id")
    List<UserMetricCountRow> countByUser();

    @Select("""
            SELECT COALESCE(AVG(rating), 0) AS avg_rating, COUNT(*) AS review_count
            FROM review
            WHERE product_id = #{productId}
              AND status = 'VISIBLE'
            """)
    RatingStats selectRatingStats(@Param("productId") Long productId);

    @Select("""
            <script>
            SELECT COALESCE(AVG(rating), 0) AS avg_rating,
                   COUNT(*) AS review_count,
                   COALESCE(SUM(CASE WHEN rating &lt;= 2 THEN 1 ELSE 0 END), 0) AS low_count
            FROM review
            WHERE status = 'VISIBLE'
              <if test="start != null">AND created_at &gt;= #{start}</if>
              <if test="end != null">AND created_at &lt; #{end}</if>
            </script>
            """)
    WindowRatingStats selectWindowStats(@Param("start") LocalDateTime start,
                                        @Param("end") LocalDateTime end);

    record RatingStats(BigDecimal avgRating, int reviewCount) {
    }

    record WindowRatingStats(BigDecimal avgRating, long reviewCount, long lowCount) {
    }
}
