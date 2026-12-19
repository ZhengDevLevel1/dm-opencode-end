package com.flower.mall.security;

import com.flower.mall.config.AppProperties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TokenStoreTest {

    @Mock
    private StringRedisTemplate redisTemplate;

    @Mock
    private ValueOperations<String, String> valueOperations;

    private TokenStore tokenStore;

    @BeforeEach
    void setUp() {
        AppProperties properties = new AppProperties();
        properties.getRedis().setEnabled(true);
        lenient().when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        tokenStore = new TokenStore(redisTemplate, properties);
    }

    @Test
    void isActiveRequiresMatchingRedisSession() {
        when(valueOperations.get("auth:session:jti-1")).thenReturn("7");

        assertThat(tokenStore.isActive("jti-1", 7L)).isTrue();
        assertThat(tokenStore.isActive("jti-1", 8L)).isFalse();
    }

    @Test
    void isActiveFailsClosedWhenRedisIsUnavailable() {
        when(valueOperations.get("auth:session:jti-1"))
                .thenThrow(new RuntimeException("redis down"));

        assertThat(tokenStore.isActive("jti-1", 7L)).isFalse();
    }

    @Test
    void revokedSessionIsNotRevivedByRedisFailure() {
        doThrow(new RuntimeException("redis down"))
                .when(valueOperations).get("auth:session:jti-2");

        tokenStore.revoke("jti-2");

        assertThat(tokenStore.isActive("jti-2", 7L)).isFalse();
    }

    @Test
    void storeFallsBackLocallyWhenRedisSetFails() {
        doThrow(new RuntimeException("redis down"))
                .when(valueOperations).set(anyString(), anyString(), any(Duration.class));

        tokenStore.store("jti-3", 9L, Duration.ofMinutes(5));

        assertThat(tokenStore.isActive("jti-3", 9L)).isTrue();
        verify(valueOperations).set("auth:session:jti-3", "9", Duration.ofMinutes(5));
    }
}
