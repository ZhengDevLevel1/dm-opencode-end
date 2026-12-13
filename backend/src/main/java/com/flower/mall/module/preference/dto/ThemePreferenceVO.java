package com.flower.mall.module.preference.dto;

import com.flower.mall.module.preference.entity.UserThemePreference;
import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.Locale;

@Data
@Builder
public class ThemePreferenceVO {

    private String mode;
    private String palette;
    private String accent;
    private String customAccent;
    private String fontFamily;
    private Double fontSize;
    private String radius;
    private String density;
    private String sidebarStyle;
    private Double scale;
    private Boolean reduceMotion;
    private Boolean highContrast;
    private String background;
    private String backgroundImage;
    private Double backgroundOpacity;
    private Integer backgroundBlur;
    private Double componentOpacity;
    private Boolean sidebarPinned;
    private Boolean sidebarLocked;
    private Boolean topbarVisible;
    private String navLayout;
    private String mascotModel;
    private Boolean mascotCollapsed;
    private Boolean couponAdminOverviewChart;
    private Boolean couponAdminVisualStats;
    private Boolean couponStaffOverview;
    private Boolean couponStaffCardChart;
    private LocalDateTime updatedAt;

    public static ThemePreferenceVO from(UserThemePreference entity) {
        return ThemePreferenceVO.builder()
                .mode(valueOr(entity.getMode(), "system"))
                .palette(valueOr(entity.getPalette(), "default"))
                .accent(valueOr(entity.getAccent(), "sky"))
                .customAccent(valueOr(entity.getCustomAccent(), "#38bdf8"))
                .fontFamily(normalizeFontFamily(entity.getFontFamily()))
                .fontSize(entity.getFontSize() == null ? 14.0 : entity.getFontSize())
                .radius(valueOr(entity.getRadius(), "default"))
                .density(valueOr(entity.getDensity(), "comfortable"))
                .sidebarStyle(valueOr(entity.getSidebarStyle(), "follow"))
                .scale(entity.getScale() == null ? 1.0 : entity.getScale())
                .reduceMotion(Boolean.TRUE.equals(entity.getReduceMotion()))
                .highContrast(Boolean.TRUE.equals(entity.getHighContrast()))
                .background(valueOr(entity.getBackground(), "solid"))
                .backgroundImage(entity.getBackgroundImage())
                .backgroundOpacity(entity.getBackgroundOpacity() == null ? 0.82 : entity.getBackgroundOpacity())
                .backgroundBlur(entity.getBackgroundBlur() == null ? 0 : entity.getBackgroundBlur())
                .componentOpacity(entity.getComponentOpacity() == null ? 1.0 : entity.getComponentOpacity())
                .sidebarPinned(Boolean.TRUE.equals(entity.getSidebarPinned()))
                .sidebarLocked(Boolean.TRUE.equals(entity.getSidebarLocked()))
                .topbarVisible(entity.getTopbarVisible() == null || Boolean.TRUE.equals(entity.getTopbarVisible()))
                .navLayout(normalizeNavLayout(entity.getNavLayout()))
                .mascotModel(normalizeMascotModel(entity.getMascotModel()))
                .mascotCollapsed(Boolean.TRUE.equals(entity.getMascotCollapsed()))
                .couponAdminOverviewChart(entity.getCouponAdminOverviewChart() == null
                        || Boolean.TRUE.equals(entity.getCouponAdminOverviewChart()))
                .couponAdminVisualStats(entity.getCouponAdminVisualStats() == null
                        || Boolean.TRUE.equals(entity.getCouponAdminVisualStats()))
                .couponStaffOverview(Boolean.TRUE.equals(entity.getCouponStaffOverview()))
                .couponStaffCardChart(Boolean.TRUE.equals(entity.getCouponStaffCardChart()))
                .updatedAt(entity.getUpdatedAt())
                .build();
    }

    private static String valueOr(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value;
    }

    private static String normalizeNavLayout(String value) {
        return "top".equalsIgnoreCase(value) ? "top" : "sidebar";
    }

    private static String normalizeMascotModel(String value) {
        return "Ava".equalsIgnoreCase(value) ? "Ava" : "Diana";
    }

    /** 把历史六字体值归并到当前四种系统字体。 */
    private static String normalizeFontFamily(String value) {
        if (value == null || value.isBlank()) {
            return "default";
        }
        return switch (value.toLowerCase(Locale.ROOT)) {
            case "default" -> "default";
            case "serif" -> "serif";
            case "rounded", "round" -> "rounded";
            case "kai", "hand" -> "kai";
            case "decol" -> "serif";
            default -> "default";
        };
    }
}
