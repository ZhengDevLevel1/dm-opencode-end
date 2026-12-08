package com.flower.mall.module.menu.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.flower.mall.common.api.PageResult;
import com.flower.mall.common.enums.UserRole;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.module.menu.dto.StaffMenuConfigItem;
import com.flower.mall.module.menu.dto.StaffMenuConfigRequest;
import com.flower.mall.module.menu.dto.StaffMenuUserVO;
import com.flower.mall.module.menu.dto.StaffMenuVO;
import com.flower.mall.module.menu.entity.StaffUserMenuConfig;
import com.flower.mall.module.menu.enums.StaffMenuAction;
import com.flower.mall.module.menu.enums.StaffMenuKey;
import com.flower.mall.module.menu.enums.StaffMenuScope;
import com.flower.mall.module.menu.mapper.StaffUserMenuConfigMapper;
import com.flower.mall.module.store.service.StoreService;
import com.flower.mall.module.user.dto.UserVO;
import com.flower.mall.module.user.entity.User;
import com.flower.mall.module.user.service.UserService;
import com.flower.mall.security.AuthUser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class StaffMenuService {

    private static final int STAFF_PAGE_SIZE = 500;

    private final StaffUserMenuConfigMapper configMapper;
    private final UserService userService;
    private final StoreService storeService;

    public List<StaffMenuVO> currentMenus() {
        AuthUser user = currentStaffUser();
        return effectiveMenus(user.getId(), false);
    }

    public void require(StaffMenuKey menuKey, StaffMenuAction action) {
        AuthUser user = SecurityUtils.currentUserOrNull();
        if (user == null) {
            throw BusinessException.of(ErrorCode.UNAUTHORIZED);
        }
        if (user.getRole() == UserRole.ADMIN) {
            return;
        }
        if (user.getRole() != UserRole.STAFF) {
            throw BusinessException.of(ErrorCode.FORBIDDEN);
        }
        StaffMenuVO menu = findMenu(user.getId(), menuKey);
        if (!menu.isEnabled()) {
            throw BusinessException.of(ErrorCode.STAFF_MENU_DISABLED);
        }
        if (!menu.getActions().contains(action.name())) {
            throw BusinessException.of(ErrorCode.STAFF_MENU_ACTION_DENIED);
        }
    }

    public List<StaffMenuUserVO> listStaff() {
        PageResult<UserVO> page = userService.page(1, STAFF_PAGE_SIZE, null, UserRole.STAFF.name(), null);
        return page.getRecords().stream().map(this::toUserVO).toList();
    }

    public StaffMenuUserVO getStaff(Long userId) {
        User user = getStaffUser(userId);
        return toUserVO(user);
    }

    @Transactional
    public StaffMenuUserVO save(Long userId, StaffMenuConfigRequest request) {
        User user = getStaffUser(userId);
        Map<String, StaffUserMenuConfig> existing = configMap(userId);
        Long operatorId = SecurityUtils.currentUserId();
        LocalDateTime now = LocalDateTime.now();
        for (StaffMenuConfigItem item : request.getMenus()) {
            StaffMenuKey menuKey = StaffMenuKey.fromKey(item.getKey());
            if (menuKey == null) {
                throw BusinessException.of(ErrorCode.BAD_REQUEST, "未知的店员菜单: " + item.getKey());
            }
            StaffMenuScope scope = parseScope(item.getScope());
            boolean enabled = Boolean.TRUE.equals(item.getEnabled());
            if (menuKey.isRequired()) {
                enabled = true;
                scope = menuKey.getDefaultScope();
            }
            scope = menuKey.clampScope(scope);
            StaffUserMenuConfig config = existing.get(menuKey.getKey());
            if (config == null) {
                config = new StaffUserMenuConfig();
                config.setUserId(userId);
                config.setMenuKey(menuKey.getKey());
                config.setEnabled(enabled ? 1 : 0);
                config.setScope(scope.name());
                config.setUpdatedBy(operatorId);
                config.setCreatedAt(now);
                config.setUpdatedAt(now);
                configMapper.insert(config);
                existing.put(menuKey.getKey(), config);
            } else {
                config.setEnabled(enabled ? 1 : 0);
                config.setScope(scope.name());
                config.setUpdatedBy(operatorId);
                config.setUpdatedAt(now);
                configMapper.updateById(config);
            }
        }
        return toUserVO(user);
    }

    private StaffMenuVO findMenu(Long userId, StaffMenuKey menuKey) {
        StaffUserMenuConfig config = configMap(userId).get(menuKey.getKey());
        return toMenuVO(menuKey, config, true);
    }

    private List<StaffMenuVO> effectiveMenus(Long userId, boolean includeDisabledActions) {
        Map<String, StaffUserMenuConfig> configs = configMap(userId);
        return java.util.Arrays.stream(StaffMenuKey.values())
                .map(menu -> toMenuVO(menu, configs.get(menu.getKey()), includeDisabledActions))
                .toList();
    }

    private StaffMenuVO toMenuVO(StaffMenuKey menu, StaffUserMenuConfig config, boolean includeDisabledActions) {
        StaffMenuScope scope = resolveScope(menu, config);
        boolean enabled = menu.isRequired() || config == null || Integer.valueOf(1).equals(config.getEnabled());
        List<String> actions = enabled || includeDisabledActions
                ? menu.actionNames(scope)
                : List.of();
        return StaffMenuVO.builder()
                .key(menu.getKey())
                .label(menu.getLabel())
                .description(menu.getDescription())
                .path(menu.getPath())
                .group(menu.getGroup())
                .scope(scope.name())
                .scopeLabel(scope.getLabel())
                .defaultScope(menu.getDefaultScope().name())
                .maxScope(menu.getMaxScope().name())
                .enabled(enabled)
                .required(menu.isRequired())
                .actions(actions)
                .availableActions(menu.availableActionNames())
                .build();
    }

    private StaffMenuUserVO toUserVO(UserVO user) {
        return toUserVO(user.getId(), user.getUsername(), user.getNickname(), user.getStoreId(), user.getStoreName());
    }

    private StaffMenuUserVO toUserVO(User user) {
        String storeName = storeService.namesByIds(
                user.getStoreId() == null ? List.of() : List.of(user.getStoreId())).get(user.getStoreId());
        return toUserVO(user.getId(), user.getUsername(), user.getNickname(), user.getStoreId(), storeName);
    }

    private StaffMenuUserVO toUserVO(Long userId, String username, String nickname, Long storeId, String storeName) {
        List<StaffMenuVO> menus = effectiveMenus(userId, true);
        LocalDateTime updatedAt = configMap(userId).values().stream()
                .map(StaffUserMenuConfig::getUpdatedAt)
                .filter(java.util.Objects::nonNull)
                .max(LocalDateTime::compareTo)
                .orElse(null);
        return StaffMenuUserVO.builder()
                .userId(userId)
                .username(username)
                .nickname(nickname)
                .storeId(storeId)
                .storeName(storeName)
                .menus(menus)
                .updatedAt(updatedAt)
                .build();
    }

    private AuthUser currentStaffUser() {
        AuthUser user = SecurityUtils.currentUserOrNull();
        if (user == null) {
            throw BusinessException.of(ErrorCode.UNAUTHORIZED);
        }
        if (user.getRole() != UserRole.STAFF && user.getRole() != UserRole.ADMIN) {
            throw BusinessException.of(ErrorCode.FORBIDDEN);
        }
        return user;
    }

    private User getStaffUser(Long userId) {
        User user = userService.getRequired(userId);
        if (!UserRole.STAFF.name().equals(user.getRole())) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "仅支持配置店员菜单");
        }
        return user;
    }

    private Map<String, StaffUserMenuConfig> configMap(Long userId) {
        List<StaffUserMenuConfig> configs = configMapper.selectList(
                Wrappers.<StaffUserMenuConfig>lambdaQuery().eq(StaffUserMenuConfig::getUserId, userId));
        Map<String, StaffUserMenuConfig> map = new HashMap<>();
        configs.forEach(config -> map.put(config.getMenuKey(), config));
        return map;
    }

    private StaffMenuScope resolveScope(StaffMenuKey menu, StaffUserMenuConfig config) {
        if (menu.isRequired()) {
            return menu.getDefaultScope();
        }
        if (config == null) {
            return menu.getDefaultScope();
        }
        try {
            return menu.clampScope(StaffMenuScope.valueOf(config.getScope()));
        } catch (IllegalArgumentException | NullPointerException ex) {
            return menu.getDefaultScope();
        }
    }

    private StaffMenuScope parseScope(String value) {
        try {
            return StaffMenuScope.valueOf(value);
        } catch (IllegalArgumentException | NullPointerException ex) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "未知的菜单范围: " + value);
        }
    }
}
