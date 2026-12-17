package com.flower.mall.module.menu.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.module.menu.dto.StaffMenuConfigItem;
import com.flower.mall.module.menu.dto.StaffMenuTemplateSaveRequest;
import com.flower.mall.module.menu.dto.StaffMenuTemplateVO;
import com.flower.mall.module.menu.entity.StaffMenuTemplate;
import com.flower.mall.module.menu.enums.StaffMenuKey;
import com.flower.mall.module.menu.enums.StaffMenuScope;
import com.flower.mall.module.menu.mapper.StaffMenuTemplateMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class StaffMenuTemplateService {

    private static final Set<String> ICONS = Set.of(
            "shield", "flower", "headset", "truck", "package", "leaf",
            "tags", "sliders", "clipboard", "chart", "ticket", "sparkles", "store", "users");
    private static final Set<String> TONES = Set.of(
            "sage", "sand", "lavender", "rose", "blue");

    private final StaffMenuTemplateMapper templateMapper;
    private final ObjectMapper objectMapper;

    public List<StaffMenuTemplateVO> list() {
        return templateMapper.selectList(
                        Wrappers.<StaffMenuTemplate>lambdaQuery().orderByAsc(StaffMenuTemplate::getId))
                .stream()
                .map(this::toVO)
                .toList();
    }

    @Transactional
    public StaffMenuTemplateVO create(StaffMenuTemplateSaveRequest request) {
        String name = normalizeName(request.getName());
        ensureNameAvailable(name, null);
        validateAppearance(request.getIcon(), request.getTone());
        List<StaffMenuConfigItem> menus = normalizeMenus(request.getMenus());
        Long operatorId = SecurityUtils.currentUserId();
        LocalDateTime now = LocalDateTime.now();

        StaffMenuTemplate template = new StaffMenuTemplate();
        template.setName(name);
        template.setDescription(normalizeDescription(request.getDescription()));
        template.setIcon(request.getIcon().trim());
        template.setTone(request.getTone().trim());
        template.setMenusJson(writeMenus(menus));
        template.setCreatedBy(operatorId);
        template.setUpdatedBy(operatorId);
        template.setCreatedAt(now);
        template.setUpdatedAt(now);
        templateMapper.insert(template);
        return toVO(template);
    }

    @Transactional
    public StaffMenuTemplateVO update(Long id, StaffMenuTemplateSaveRequest request) {
        StaffMenuTemplate template = getTemplate(id);
        String name = normalizeName(request.getName());
        ensureNameAvailable(name, id);
        validateAppearance(request.getIcon(), request.getTone());
        List<StaffMenuConfigItem> menus = normalizeMenus(request.getMenus());

        template.setName(name);
        template.setDescription(normalizeDescription(request.getDescription()));
        template.setIcon(request.getIcon().trim());
        template.setTone(request.getTone().trim());
        template.setMenusJson(writeMenus(menus));
        template.setUpdatedBy(SecurityUtils.currentUserId());
        template.setUpdatedAt(LocalDateTime.now());
        templateMapper.updateById(template);
        return toVO(template);
    }

    @Transactional
    public void delete(Long id) {
        StaffMenuTemplate template = getTemplate(id);
        templateMapper.deleteById(template.getId());
    }

    private StaffMenuTemplate getTemplate(Long id) {
        StaffMenuTemplate template = templateMapper.selectById(id);
        if (template == null) {
            throw BusinessException.of(ErrorCode.STAFF_MENU_TEMPLATE_NOT_FOUND);
        }
        return template;
    }

    private void ensureNameAvailable(String name, Long id) {
        Long count = templateMapper.selectCount(Wrappers.<StaffMenuTemplate>lambdaQuery()
                .eq(StaffMenuTemplate::getName, name)
                .ne(id != null, StaffMenuTemplate::getId, id));
        if (count != null && count > 0) {
            throw BusinessException.of(ErrorCode.STAFF_MENU_TEMPLATE_NAME_DUPLICATED);
        }
    }

    private void validateAppearance(String icon, String tone) {
        if (!ICONS.contains(icon.trim())) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "未知的角色模板图标");
        }
        if (!TONES.contains(tone.trim())) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "未知的角色模板色调");
        }
    }

    private String normalizeName(String name) {
        String value = name == null ? "" : name.trim();
        if (value.isEmpty()) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "模板名称不能为空");
        }
        return value;
    }

    private String normalizeDescription(String description) {
        return description == null ? "" : description.trim();
    }

    private List<StaffMenuConfigItem> normalizeMenus(List<StaffMenuConfigItem> menus) {
        Map<String, StaffMenuConfigItem> provided = new HashMap<>();
        for (StaffMenuConfigItem item : menus) {
            StaffMenuKey menuKey = StaffMenuKey.fromKey(item.getKey());
            if (menuKey == null) {
                throw BusinessException.of(ErrorCode.BAD_REQUEST, "未知的店员菜单: " + item.getKey());
            }
            if (provided.put(menuKey.getKey(), item) != null) {
                throw BusinessException.of(ErrorCode.BAD_REQUEST, "菜单配置重复: " + item.getKey());
            }
        }

        List<StaffMenuConfigItem> normalized = new ArrayList<>();
        for (StaffMenuKey menu : StaffMenuKey.values()) {
            StaffMenuConfigItem input = provided.get(menu.getKey());
            StaffMenuConfigItem item = new StaffMenuConfigItem();
            item.setKey(menu.getKey());
            if (menu.isRequired()) {
                item.setEnabled(true);
                item.setScope(menu.getDefaultScope().name());
            } else if (input == null) {
                item.setEnabled(false);
                item.setScope(menu.getDefaultScope().name());
            } else {
                item.setEnabled(Boolean.TRUE.equals(input.getEnabled()));
                item.setScope(menu.clampScope(parseScope(input.getScope())).name());
            }
            normalized.add(item);
        }
        return normalized;
    }

    private StaffMenuScope parseScope(String value) {
        try {
            return StaffMenuScope.valueOf(value);
        } catch (IllegalArgumentException | NullPointerException ex) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "未知的菜单范围: " + value);
        }
    }

    private String writeMenus(List<StaffMenuConfigItem> menus) {
        try {
            return objectMapper.writeValueAsString(menus);
        } catch (Exception exception) {
            throw BusinessException.of(ErrorCode.INTERNAL_ERROR, "角色模板保存失败");
        }
    }

    private List<StaffMenuConfigItem> readMenus(String json) {
        try {
            List<StaffMenuConfigItem> menus = objectMapper.readValue(
                    json, new TypeReference<List<StaffMenuConfigItem>>() {
                    });
            return normalizeMenus(menus);
        } catch (Exception exception) {
            return normalizeMenus(List.of());
        }
    }

    private StaffMenuTemplateVO toVO(StaffMenuTemplate template) {
        return StaffMenuTemplateVO.builder()
                .id(template.getId())
                .name(template.getName())
                .description(template.getDescription())
                .icon(template.getIcon())
                .tone(template.getTone())
                .menus(readMenus(template.getMenusJson()))
                .updatedAt(template.getUpdatedAt())
                .build();
    }
}
