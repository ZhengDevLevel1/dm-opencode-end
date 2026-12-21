package com.flower.mall.module.announcement.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.module.announcement.dto.AnnouncementRequest;
import com.flower.mall.module.announcement.dto.AnnouncementVO;
import com.flower.mall.module.announcement.entity.Announcement;
import com.flower.mall.module.announcement.mapper.AnnouncementMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AnnouncementService {

    private static final int MAX_ACTIVE_ANNOUNCEMENTS = 7;

    private final AnnouncementMapper announcementMapper;

    public List<AnnouncementVO> listActive() {
        return announcementMapper.selectList(Wrappers.<Announcement>lambdaQuery()
                        .eq(Announcement::getEnabled, true)
                        .orderByDesc(Announcement::getViewCount)
                        .orderByDesc(Announcement::getPublishedAt)
                        .orderByDesc(Announcement::getId)
                        .last("LIMIT " + MAX_ACTIVE_ANNOUNCEMENTS))
                .stream()
                .map(AnnouncementVO::from)
                .toList();
    }

    public List<AnnouncementVO> listAll() {
        return announcementMapper.selectList(Wrappers.<Announcement>lambdaQuery()
                        .orderByDesc(Announcement::getPinned)
                        .orderByDesc(Announcement::getPublishedAt)
                        .orderByDesc(Announcement::getId))
                .stream()
                .map(AnnouncementVO::from)
                .toList();
    }

    @Transactional
    public int incrementView(Long id) {
        Announcement announcement = announcementMapper.selectById(id);
        if (announcement == null || !Boolean.TRUE.equals(announcement.getEnabled())) {
            throw BusinessException.of(ErrorCode.NOT_FOUND, "公告不存在");
        }
        announcementMapper.update(null, Wrappers.<Announcement>lambdaUpdate()
                .eq(Announcement::getId, id)
                .eq(Announcement::getEnabled, true)
                .setSql("view_count = view_count + 1"));
        Announcement updated = announcementMapper.selectById(id);
        return updated == null || updated.getViewCount() == null ? 0 : updated.getViewCount();
    }

    @Transactional
    public AnnouncementVO create(AnnouncementRequest request) {
        Announcement announcement = new Announcement();
        apply(announcement, request);
        if (Boolean.TRUE.equals(announcement.getEnabled())) {
            ensureActiveCapacity(null);
        }
        announcement.setViewCount(0);
        announcement.setUpdatedBy(SecurityUtils.currentUserId());
        announcementMapper.insert(announcement);
        return AnnouncementVO.from(announcementMapper.selectById(announcement.getId()));
    }

    @Transactional
    public AnnouncementVO update(Long id, AnnouncementRequest request) {
        Announcement announcement = getRequired(id);
        boolean wasEnabled = Boolean.TRUE.equals(announcement.getEnabled());
        apply(announcement, request);
        if (!wasEnabled && Boolean.TRUE.equals(announcement.getEnabled())) {
            ensureActiveCapacity(id);
        }
        announcement.setUpdatedBy(SecurityUtils.currentUserId());
        announcement.setUpdatedAt(null);
        announcementMapper.updateById(announcement);
        return AnnouncementVO.from(announcementMapper.selectById(id));
    }

    @Transactional
    public void delete(Long id) {
        getRequired(id);
        announcementMapper.deleteById(id);
    }

    private Announcement getRequired(Long id) {
        Announcement announcement = announcementMapper.selectById(id);
        if (announcement == null) {
            throw BusinessException.of(ErrorCode.NOT_FOUND, "公告不存在");
        }
        return announcement;
    }

    private void ensureActiveCapacity(Long excludeId) {
        Long activeCount = announcementMapper.selectCount(Wrappers.<Announcement>lambdaQuery()
                .eq(Announcement::getEnabled, true)
                .ne(excludeId != null, Announcement::getId, excludeId));
        if (activeCount != null && activeCount >= MAX_ACTIVE_ANNOUNCEMENTS) {
            throw BusinessException.of(ErrorCode.ANNOUNCEMENT_LIMIT_EXCEEDED);
        }
    }

    private void apply(Announcement announcement, AnnouncementRequest request) {
        announcement.setTitle(request.getTitle().trim());
        announcement.setSummary(StringUtils.hasText(request.getSummary())
                ? request.getSummary().trim() : null);
        announcement.setContent(request.getContent().trim());
        announcement.setCategory(request.getCategory());
        announcement.setPinned(Boolean.TRUE.equals(request.getPinned()));
        announcement.setHot(Boolean.TRUE.equals(request.getHot()));
        announcement.setEnabled(request.getEnabled() == null || request.getEnabled());
        LocalDateTime publishedAt = request.getPublishedAt();
        if (publishedAt == null && announcement.getPublishedAt() == null) {
            publishedAt = LocalDateTime.now();
        }
        if (publishedAt != null) {
            announcement.setPublishedAt(publishedAt);
        }
    }
}
