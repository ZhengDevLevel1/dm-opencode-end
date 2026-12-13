package com.flower.mall.module.preference.service;

import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.module.preference.dto.MapPreferenceRequest;
import com.flower.mall.module.preference.dto.MapPreferenceVO;
import com.flower.mall.module.preference.dto.ThemePreferenceRequest;
import com.flower.mall.module.preference.dto.ThemePreferenceVO;
import com.flower.mall.module.preference.entity.UserThemePreference;
import com.flower.mall.module.preference.mapper.UserThemePreferenceMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ThemePreferenceService {

    private final UserThemePreferenceMapper preferenceMapper;

    public ThemePreferenceVO get() {
        UserThemePreference preference = preferenceMapper.selectById(SecurityUtils.currentUserId());
        return preference == null ? null : ThemePreferenceVO.from(preference);
    }

    public MapPreferenceVO getMap() {
        return MapPreferenceVO.from(preferenceMapper.selectById(SecurityUtils.currentUserId()));
    }

    @Transactional
    public MapPreferenceVO updateMap(MapPreferenceRequest request) {
        if (request.getSnapToLandmark() == null && request.getShowDeliveryRadius() == null) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "地图偏好设置不能为空");
        }
        Long userId = SecurityUtils.currentUserId();
        UserThemePreference preference = preferenceMapper.selectById(userId);
        boolean create = preference == null;
        if (create) {
            preference = new UserThemePreference();
            preference.setUserId(userId);
        }
        if (request.getSnapToLandmark() != null) {
            preference.setMapSnapToLandmark(request.getSnapToLandmark());
        }
        if (request.getShowDeliveryRadius() != null) {
            preference.setMapShowDeliveryRadius(request.getShowDeliveryRadius());
        }
        if (create) {
            try {
                preferenceMapper.insert(preference);
            } catch (DuplicateKeyException ignored) {
                preferenceMapper.updateById(preference);
            }
        } else {
            preferenceMapper.updateById(preference);
        }
        return MapPreferenceVO.from(preferenceMapper.selectById(userId));
    }

    @Transactional
    public ThemePreferenceVO update(ThemePreferenceRequest request) {
        Long userId = SecurityUtils.currentUserId();
        UserThemePreference preference = preferenceMapper.selectById(userId);
        boolean create = preference == null;
        if (create) {
            preference = new UserThemePreference();
            preference.setUserId(userId);
        }
        apply(preference, request);
        if (create) {
            try {
                preferenceMapper.insert(preference);
            } catch (DuplicateKeyException ignored) {
                preferenceMapper.updateById(preference);
            }
        } else {
            preferenceMapper.updateById(preference);
        }
        return ThemePreferenceVO.from(preferenceMapper.selectById(userId));
    }

    private void apply(UserThemePreference target, ThemePreferenceRequest source) {
        target.setMode(source.getMode());
        target.setPalette(source.getPalette());
        target.setAccent(source.getAccent());
        target.setCustomAccent(source.getCustomAccent());
        target.setFontFamily(source.getFontFamily());
        target.setFontSize(source.getFontSize());
        target.setRadius(source.getRadius());
        target.setDensity(source.getDensity());
        target.setSidebarStyle(source.getSidebarStyle());
        target.setScale(source.getScale());
        target.setReduceMotion(source.getReduceMotion());
        target.setHighContrast(source.getHighContrast());
        target.setBackground(source.getBackground());
        target.setBackgroundImage(source.getBackgroundImage());
        target.setBackgroundOpacity(source.getBackgroundOpacity());
        target.setBackgroundBlur(source.getBackgroundBlur());
        target.setComponentOpacity(source.getComponentOpacity());
        boolean locked = Boolean.TRUE.equals(source.getSidebarLocked());
        target.setSidebarPinned(!locked && Boolean.TRUE.equals(source.getSidebarPinned()));
        target.setSidebarLocked(locked);
        if (source.getTopbarVisible() != null) {
            target.setTopbarVisible(source.getTopbarVisible());
        }
        if (source.getNavLayout() != null) {
            target.setNavLayout(source.getNavLayout());
        }
        if (source.getMascotModel() != null) {
            target.setMascotModel(source.getMascotModel());
        }
        if (source.getMascotCollapsed() != null) {
            target.setMascotCollapsed(source.getMascotCollapsed());
        }
        if (source.getCouponAdminOverviewChart() != null) {
            target.setCouponAdminOverviewChart(source.getCouponAdminOverviewChart());
        }
        if (source.getCouponAdminVisualStats() != null) {
            target.setCouponAdminVisualStats(source.getCouponAdminVisualStats());
        }
        if (source.getCouponStaffOverview() != null) {
            target.setCouponStaffOverview(source.getCouponStaffOverview());
        }
        if (source.getCouponStaffCardChart() != null) {
            target.setCouponStaffCardChart(source.getCouponStaffCardChart());
        }
    }
}
