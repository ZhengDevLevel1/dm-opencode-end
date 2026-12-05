package com.flower.mall.module.announcement.service;

import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.module.announcement.dto.AnnouncementRequest;
import com.flower.mall.module.announcement.dto.AnnouncementVO;
import com.flower.mall.module.announcement.entity.Announcement;
import com.flower.mall.module.announcement.mapper.AnnouncementMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
public class AnnouncementService {

    private static final long SETTING_ID = 1L;

    private final AnnouncementMapper announcementMapper;

    public AnnouncementVO get() {
        return AnnouncementVO.from(getOrCreate());
    }

    @Transactional
    public AnnouncementVO update(AnnouncementRequest request) {
        Announcement announcement = getOrCreate();
        if (request.getContent() != null) {
            announcement.setContent(StringUtils.hasText(request.getContent())
                    ? request.getContent().trim() : null);
        }
        if (request.getEnabled() != null) {
            announcement.setEnabled(request.getEnabled());
        }
        announcement.setUpdatedBy(SecurityUtils.currentUserId());
        announcement.setUpdatedAt(null);
        announcementMapper.updateById(announcement);
        return AnnouncementVO.from(announcementMapper.selectById(SETTING_ID));
    }

    private Announcement getOrCreate() {
        Announcement announcement = announcementMapper.selectById(SETTING_ID);
        if (announcement != null) {
            return announcement;
        }
        Announcement created = new Announcement();
        created.setId(SETTING_ID);
        created.setEnabled(true);
        try {
            announcementMapper.insert(created);
        } catch (DuplicateKeyException ignored) {
            // Another request created the singleton row first.
        }
        return announcementMapper.selectById(SETTING_ID);
    }
}
