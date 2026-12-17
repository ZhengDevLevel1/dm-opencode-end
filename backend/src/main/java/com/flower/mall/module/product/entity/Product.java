package com.flower.mall.module.product.entity;

import com.baomidou.mybatisplus.annotation.FieldFill;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.annotation.Version;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@TableName("product")
public class Product {

    @TableId(type = IdType.AUTO)
    private Long id;

    private String name;

    private String category;

    private String flowerMeaning;

    private String occasionTags;

    private String festivalTags;

    private BigDecimal price;

    private BigDecimal originalPrice;

    private Integer stock;

    private String imageUrl;

    private String description;

    private String giftAccessories;

    private String careGuide;

    private String aiTags;

    private String aiSellingPoints;

    private String seasonSuitability;

    private Integer salesCount;

    private BigDecimal ratingAvg;

    private Integer ratingCount;

    private String status;

    @Version
    private Integer version;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createdAt;

    @TableField(fill = FieldFill.INSERT_UPDATE)
    private LocalDateTime updatedAt;

    @TableLogic(value = "null", delval = "now()")
    private LocalDateTime deletedAt;
}
