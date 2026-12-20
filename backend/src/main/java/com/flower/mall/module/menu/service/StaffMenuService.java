package com.flower.mall.module.menu.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.mall.common.api.PageResult;
import com.flower.mall.common.api.PageUtils;
import com.flower.mall.common.enums.UserRole;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.module.log.support.OperationLogContext;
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
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class StaffMenuService {

    private final StaffUserMenuConfigMapper configMapper;
    private final UserService userService;
    private final StoreService storeService;
    private final ObjectMapper objectMapper;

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
        List<StaffMenuUserVO> staff = new ArrayList<>();
        long pageNo = 1;
        while (true) {
            PageResult<UserVO> page = userService.page(pageNo, PageUtils.MAX_SIZE,
                    null, UserRole.STAFF.name(), null);
            page.getRecords().stream().map(this::toUserVO).forEach(staff::add);
            if (page.getRecords().size() < PageUtils.MAX_SIZE || pageNo >= page.getPages()) {
                return staff;
            }
            pageNo++;
        }
    }

    public StaffMenuUserVO getStaff(Long userId) {
        User user = getStaffUser(userId);
        return toUserVO(user);
    }

    @Transactional
    public StaffMenuUserVO save(Long userId, StaffMenuConfigRequest request) {
        User user = getStaffUser(userId);
        Map<String, StaffUserMenuConfig> existing = configMap(userId);
        List<StaffMenuVO> before = effectiveMenus(existing, true);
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
        recordConfigDetail(user, before, effectiveMenus(existing, true));
        return toUserVO(user);
    }

    private void recordConfigDetail(User user, List<StaffMenuVO> before, List<StaffMenuVO> after) {
        Map<String, StaffMenuVO> beforeByKey = new HashMap<>();
        before.forEach(menu -> beforeByKey.put(menu.getKey(), menu));
        int enabled = 0;
        int readOnly = 0;
        int maintain = 0;
        int full = 0;
        int opened = 0;
        int closed = 0;
        int adjusted = 0;
        List<Map<String, Object>> changes = new ArrayList<>();
        for (StaffMenuVO menu : after) {
            if (menu.isEnabled()) {
                enabled++;
                switch (menu.getScope()) {
                    case "READ_ONLY" -> readOnly++;
                    case "FULL" -> full++;
                    default -> maintain++;
                }
            }
            StaffMenuVO previous = beforeByKey.get(menu.getKey());
            if (previous == null) {
                continue;
            }
            if (previous.isEnabled() != menu.isEnabled()) {
                if (menu.isEnabled()) {
                    opened++;
                    changes.add(change(menu.getLabel(), "关闭", menu.getScopeLabel()));
                } else {
                    closed++;
                    changes.add(change(menu.getLabel(), previous.getScopeLabel(), "关闭"));
                }
            } else if (menu.isEnabled() && !previous.getScope().equals(menu.getScope())) {
                adjusted++;
                changes.add(change(menu.getLabel(), previous.getScopeLabel(), menu.getScopeLabel()));
            }
        }
        List<String> parts = new ArrayList<>();
        if (opened > 0) {
            parts.add("开启 " + opened + " 项");
        }
        if (closed > 0) {
            parts.add("关闭 " + closed + " 项");
        }
        if (adjusted > 0) {
            parts.add("调整 " + adjusted + " 项范围");
        }
        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("kind", "STAFF_MENU_CONFIG");
        detail.put("targetUserId", user.getId());
        detail.put("targetName", user.getNickname() == null ? user.getUsername() : user.getNickname());
        detail.put("summary", parts.isEmpty() ? "未改变现有权限" : String.join("，", parts));
        detail.put("total", after.size());
        detail.put("enabled", enabled);
        detail.put("readOnly", readOnly);
        detail.put("maintain", maintain);
        detail.put("full", full);
        detail.put("changes", changes);
        try {
            OperationLogContext.setDetail(objectMapper.writeValueAsString(detail));
        } catch (Exception ignored) {
        }
    }

    private Map<String, Object> change(String label, String from, String to) {
        Map<String, Object> change = new LinkedHashMap<>();
        change.put("label", label);
        change.put("from", from);
        change.put("to", to);
        return change;
    }

    private StaffMenuVO findMenu(Long userId, StaffMenuKey menuKey) {
        StaffUserMenuConfig config = configMap(userId).get(menuKey.getKey());
        return toMenuVO(menuKey, config, true);
    }

    private List<StaffMenuVO> effectiveMenus(Long userId, boolean includeDisabledActions) {
        return effectiveMenus(configMap(userId), includeDisabledActions);
    }

    private List<StaffMenuVO> effectiveMenus(Map<String, StaffUserMenuConfig> configs,
                                              boolean includeDisabledActions) {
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
        return toUserVO(user.getId(), user.getUsername(), user.getNickname(), user.getAvatarUrl(),
                user.getStoreId(), user.getStoreName());
    }

    private StaffMenuUserVO toUserVO(User user) {
        String storeName = user.getStoreId() == null
                ? null
                : storeService.namesByIds(List.of(user.getStoreId())).get(user.getStoreId());
        return toUserVO(user.getId(), user.getUsername(), user.getNickname(), user.getAvatarUrl(),
                user.getStoreId(), storeName);
    }

    private StaffMenuUserVO toUserVO(Long userId, String username, String nickname, String avatarUrl,
                                     Long storeId, String storeName) {
        Map<String, StaffUserMenuConfig> configs = configMap(userId);
        List<StaffMenuVO> menus = effectiveMenus(configs, true);
        LocalDateTime updatedAt = configs.values().stream()
                .map(StaffUserMenuConfig::getUpdatedAt)
                .filter(java.util.Objects::nonNull)
                .max(LocalDateTime::compareTo)
                .orElse(null);
        return StaffMenuUserVO.builder()
                .userId(userId)
                .username(username)
                .nickname(nickname)
                .avatarUrl(avatarUrl)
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
