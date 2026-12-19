package com.flower.mall.module.ai.service;

import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.config.AppProperties;
import com.flower.mall.module.ai.dto.AiSessionVO;
import com.flower.mall.security.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneId;

@Service
@RequiredArgsConstructor
public class AiAnonymousSessionService {

    private static final String SESSION_PREFIX = "as1";
    private static final long MIN_TTL_SECONDS = 60L;

    private final JwtService jwtService;
    private final AppProperties properties;

    public AiSessionVO issue() {
        long ttlSeconds = Math.max(MIN_TTL_SECONDS,
                properties.getAi().getAnonymousSessionTtlSeconds());
        JwtService.SignedSession session = jwtService.issueSignedSession(
                SESSION_PREFIX, Duration.ofSeconds(ttlSeconds));
        return AiSessionVO.builder()
                .sessionId(session.token())
                .expiresAt(LocalDateTime.ofInstant(session.expiresAt(), ZoneId.systemDefault()))
                .build();
    }

    public String requireValid(String sessionId) {
        if (!jwtService.verifySignedSession(SESSION_PREFIX, sessionId)) {
            throw BusinessException.of(ErrorCode.AI_SESSION_INVALID);
        }
        return sessionId;
    }
}
