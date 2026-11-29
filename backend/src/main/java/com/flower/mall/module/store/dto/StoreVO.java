package com.flower.mall.module.store.dto;

import com.flower.mall.module.store.entity.Store;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StoreVO {

    private Long id;
    private String name;
    private String phone;
    private String province;
    private String city;
    private String district;
    private String detailAddress;
    private String fullAddress;
    private BigDecimal longitude;
    private BigDecimal latitude;
    private BigDecimal deliveryRadiusKm;
    private Integer enabled;
    private Integer sortOrder;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public static StoreVO from(Store store) {
        if (store == null) {
            return null;
        }
        return StoreVO.builder()
                .id(store.getId())
                .name(store.getName())
                .phone(store.getPhone())
                .province(store.getProvince())
                .city(store.getCity())
                .district(store.getDistrict())
                .detailAddress(store.getDetailAddress())
                .fullAddress(fullAddress(store))
                .longitude(store.getLongitude())
                .latitude(store.getLatitude())
                .deliveryRadiusKm(store.getDeliveryRadiusKm())
                .enabled(store.getEnabled())
                .sortOrder(store.getSortOrder())
                .createdAt(store.getCreatedAt())
                .updatedAt(store.getUpdatedAt())
                .build();
    }

    public static String fullAddress(Store store) {
        if (store == null) {
            return null;
        }
        if (StringUtils.hasText(store.getFormattedAddress())) {
            return store.getFormattedAddress().trim();
        }
        StringBuilder builder = new StringBuilder();
        append(builder, store.getProvince());
        append(builder, store.getCity());
        append(builder, store.getDistrict());
        append(builder, store.getDetailAddress());
        return builder.length() == 0 ? null : builder.toString();
    }

    private static void append(StringBuilder builder, String value) {
        if (!StringUtils.hasText(value)) {
            return;
        }
        String text = value.trim();
        if (builder.indexOf(text) >= 0) {
            return;
        }
        builder.append(text);
    }
}
