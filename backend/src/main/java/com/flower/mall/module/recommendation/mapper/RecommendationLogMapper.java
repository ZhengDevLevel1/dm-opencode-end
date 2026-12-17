package com.flower.mall.module.recommendation.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.flower.mall.module.recommendation.entity.RecommendationLog;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.time.LocalDateTime;
import java.util.List;

@Mapper
public interface RecommendationLogMapper extends BaseMapper<RecommendationLog> {

    @Select("""
            <script>
            SELECT *
            FROM recommendation_log
            WHERE 1 = 1
              <if test="scene != null and scene != ''">AND scene = #{scene}</if>
              <if test="start != null">AND created_at &gt;= #{start}</if>
              <if test="end != null">AND created_at &lt; #{end}</if>
            ORDER BY created_at DESC, id DESC
            LIMIT #{limit}
            </script>
            """)
    List<RecommendationLog> selectRecent(@Param("scene") String scene,
                                         @Param("start") LocalDateTime start,
                                         @Param("end") LocalDateTime end,
                                         @Param("limit") int limit);
}
