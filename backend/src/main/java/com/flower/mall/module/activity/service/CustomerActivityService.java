package com.flower.mall.module.activity.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.flower.mall.common.enums.ActivityEventType;
import com.flower.mall.common.enums.UserRole;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.module.activity.dto.ActivityEventRequest;
import com.flower.mall.module.activity.dto.ActivityHeartbeatVO;
import com.flower.mall.module.activity.entity.CustomerActivityEvent;
import com.flower.mall.module.activity.entity.CustomerOnlineSession;
import com.flower.mall.module.activity.mapper.CustomerActivityEventMapper;
import com.flower.mall.module.activity.mapper.CustomerOnlineSessionMapper;
import com.flower.mall.module.product.mapper.ProductMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CustomerActivityService {

    public static final long ONLINE_TIMEOUT_SECONDS = 90;

    private final CustomerOnlineSessionMapper sessionMapper;
    private final CustomerActivityEventMapper eventMapper;
    private final ProductMapper productMapper;

    @Transactional
    public ActivityHeartbeatVO heartbeat(String requestedSessionKey) {
        Long userId = requireCustomer();
        LocalDateTime now = LocalDateTime.now();
        CustomerOnlineSession session = touchSession(userId, now);
        return ActivityHeartbeatVO.builder()
                .sessionKey(session.getSessionKey())
                .startedAt(session.getStartedAt())
                .onlineSeconds(secondsBetween(session.getStartedAt(), now))
                .online(true)
                .build();
    }

    @Transactional
    public ActivityHeartbeatVO recordEvent(ActivityEventRequest request) {
        Long userId = requireCustomer();
        ActivityEventType type;
        try {
            type = ActivityEventType.valueOf(request.getEventType());
        } catch (IllegalArgumentException ex) {
            throw BusinessException.of(ErrorCode.ACTIVITY_EVENT_INVALID);
        }
        if (productMapper.selectById(request.getProductId()) == null) {
            throw BusinessException.of(ErrorCode.PRODUCT_NOT_FOUND);
        }
        LocalDateTime now = LocalDateTime.now();
        CustomerOnlineSession session = touchSession(userId, now);
        CustomerActivityEvent event = new CustomerActivityEvent();
        event.setUserId(userId);
        event.setSessionKey(session.getSessionKey());
        event.setEventType(type.name());
        event.setProductId(request.getProductId());
        event.setCreatedAt(now);
        eventMapper.insert(event);
        return ActivityHeartbeatVO.builder()
                .sessionKey(session.getSessionKey())
                .startedAt(session.getStartedAt())
                .onlineSeconds(secondsBetween(session.getStartedAt(), now))
                .online(true)
                .build();
    }

    @Transactional
    public void end(String sessionKey) {
        Long userId = requireCustomer();
        if (sessionKey == null || sessionKey.isBlank()) {
            return;
        }
        CustomerOnlineSession session = sessionMapper.selectOne(Wrappers.<CustomerOnlineSession>lambdaQuery()
                .eq(CustomerOnlineSession::getUserId, userId)
                .eq(CustomerOnlineSession::getSessionKey, sessionKey)
                .isNull(CustomerOnlineSession::getEndedAt)
                .last("LIMIT 1"));
        if (session != null) {
            closeSession(session, LocalDateTime.now());
        }
    }

    private CustomerOnlineSession touchSession(Long userId, LocalDateTime now) {
        CustomerOnlineSession open = sessionMapper.selectOne(Wrappers.<CustomerOnlineSession>lambdaQuery()
                .eq(CustomerOnlineSession::getUserId, userId)
                .isNull(CustomerOnlineSession::getEndedAt)
                .orderByDesc(CustomerOnlineSession::getId)
                .last("LIMIT 1"));
        if (open != null) {
            LocalDateTime last = open.getLastHeartbeatAt() == null
                    ? open.getStartedAt() : open.getLastHeartbeatAt();
            if (last != null && !last.isBefore(now.minusSeconds(ONLINE_TIMEOUT_SECONDS))) {
                open.setLastHeartbeatAt(now);
                open.setDurationSeconds(secondsBetween(open.getStartedAt(), now));
                sessionMapper.updateById(open);
                return open;
            }
            closeSession(open, last);
        }
        CustomerOnlineSession created = new CustomerOnlineSession();
        created.setUserId(userId);
        created.setSessionKey(UUID.randomUUID().toString().replace("-", ""));
        created.setStartedAt(now);
        created.setLastHeartbeatAt(now);
        created.setDurationSeconds(0L);
        sessionMapper.insert(created);
        return created;
    }

    private void closeSession(CustomerOnlineSession session, LocalDateTime end) {
        LocalDateTime actualEnd = end == null ? LocalDateTime.now() : end;
        session.setEndedAt(actualEnd);
        session.setLastHeartbeatAt(actualEnd);
        session.setDurationSeconds(secondsBetween(session.getStartedAt(), actualEnd));
        sessionMapper.updateById(session);
    }

    private Long requireCustomer() {
        if (!SecurityUtils.hasRole(UserRole.CUSTOMER)) {
            throw BusinessException.of(ErrorCode.FORBIDDEN);
        }
        return SecurityUtils.currentUserId();
    }

    private long secondsBetween(LocalDateTime start, LocalDateTime end) {
        if (start == null || end == null) {
            return 0;
        }
        long seconds = Duration.between(start, end).getSeconds();
        return Math.max(seconds, 0);
    }
}
