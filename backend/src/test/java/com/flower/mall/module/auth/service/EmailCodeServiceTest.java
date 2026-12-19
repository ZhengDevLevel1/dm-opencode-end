package com.flower.mall.module.auth.service;

import com.flower.mall.common.enums.EmailCodeScene;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.config.AppProperties;
import com.flower.mall.module.user.mapper.UserMapper;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Properties;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EmailCodeServiceTest {

    private static final String EMAIL = "code-test@flower.test";
    private static final String CODE = "246810";

    @Mock
    private JavaMailSender mailSender;

    @Mock
    private UserMapper userMapper;

    @Mock
    private StringRedisTemplate redisTemplate;

    private AppProperties properties;
    private EmailCodeService service;
    private MimeMessage mimeMessage;

    @BeforeEach
    void setUp() {
        properties = new AppProperties();
        properties.getRedis().setEnabled(false);
        mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
        lenient().when(mailSender.createMimeMessage()).thenReturn(mimeMessage);
        service = newService();
        ReflectionTestUtils.setField(service, "from", "noreply@flower.test");
    }

    @Test
    void codeIsSingleUseAndCooldownPersistsAfterVerification() {
        service.sendCode(EMAIL, EmailCodeScene.REGISTER);

        service.verifyAndConsume(EMAIL, EmailCodeScene.REGISTER, CODE);
        assertErrorCode(() -> service.verifyAndConsume(EMAIL, EmailCodeScene.REGISTER, CODE),
                ErrorCode.EMAIL_CODE_INVALID);
        assertErrorCode(() -> service.sendCode(EMAIL, EmailCodeScene.REGISTER),
                ErrorCode.EMAIL_CODE_TOO_FREQUENT);
    }

    @Test
    void fiveFailedAttemptsInvalidateCodeAtomically() {
        service.sendCode(EMAIL, EmailCodeScene.REGISTER);

        for (int attempt = 0; attempt < 5; attempt++) {
            assertErrorCode(() -> service.verifyAndConsume(EMAIL, EmailCodeScene.REGISTER, "000000"),
                    ErrorCode.EMAIL_CODE_INVALID);
        }
        assertErrorCode(() -> service.verifyAndConsume(EMAIL, EmailCodeScene.REGISTER, CODE),
                ErrorCode.EMAIL_CODE_INVALID);
    }

    @Test
    void mailFailureReleasesSendReservation() {
        ReflectionTestUtils.setField(service, "from", "");
        assertErrorCode(() -> service.sendCode(EMAIL, EmailCodeScene.REGISTER),
                ErrorCode.MAIL_SEND_FAILED);

        ReflectionTestUtils.setField(service, "from", "noreply@flower.test");
        assertThatCode(() -> service.sendCode(EMAIL, EmailCodeScene.REGISTER))
                .doesNotThrowAnyException();
        verify(mailSender, times(1)).send(any(MimeMessage.class));
    }

    @Test
    void redisBackedSendAndVerifyUseAtomicScripts() {
        properties.getRedis().setEnabled(true);
        service = newService();
        ReflectionTestUtils.setField(service, "from", "noreply@flower.test");
        when(redisTemplate.execute(anyRedisScript(), anyList(), any(), any(), any(), any()))
                .thenReturn(1L);
        when(redisTemplate.execute(anyRedisScript(), anyList(), any(), any()))
                .thenReturn(1L);

        service.sendCode(EMAIL, EmailCodeScene.REGISTER);
        service.verifyAndConsume(EMAIL, EmailCodeScene.REGISTER, CODE);

        verify(redisTemplate, times(1)).execute(
                anyRedisScript(), anyList(), any(), any(), any(), any());
        verify(redisTemplate, times(1)).execute(
                anyRedisScript(), anyList(), any(), any());
        verify(mailSender).send(mimeMessage);
    }

    @Test
    void redisRateLimitRejectsWithoutSendingMail() {
        properties.getRedis().setEnabled(true);
        service = newService();
        ReflectionTestUtils.setField(service, "from", "noreply@flower.test");
        when(redisTemplate.execute(anyRedisScript(), anyList(), any(), any(), any(), any()))
                .thenReturn(0L);

        assertErrorCode(() -> service.sendCode(EMAIL, EmailCodeScene.REGISTER),
                ErrorCode.EMAIL_CODE_TOO_FREQUENT);
        verify(mailSender, never()).send(any(MimeMessage.class));
    }

    @Test
    void redisFailureFallsBackToLocalAtomicStore() {
        properties.getRedis().setEnabled(true);
        service = newService();
        ReflectionTestUtils.setField(service, "from", "noreply@flower.test");
        when(redisTemplate.execute(anyRedisScript(), anyList(), any(), any(), any(), any()))
                .thenThrow(new RuntimeException("redis down"));
        when(redisTemplate.execute(anyRedisScript(), anyList(), any(), any()))
                .thenThrow(new RuntimeException("redis down"));

        service.sendCode(EMAIL, EmailCodeScene.REGISTER);
        service.verifyAndConsume(EMAIL, EmailCodeScene.REGISTER, CODE);

        verify(mailSender).send(mimeMessage);
    }

    private EmailCodeService newService() {
        return new EmailCodeService(mailSender, userMapper, redisTemplate, properties) {
            @Override
            protected String generateCode() {
                return CODE;
            }
        };
    }

    private RedisScript<Long> anyRedisScript() {
        return any();
    }

    private void assertErrorCode(ThrowingCallable callable, ErrorCode expected) {
        assertThatThrownBy(callable::call)
                .isInstanceOfSatisfying(BusinessException.class,
                        exception -> org.assertj.core.api.Assertions.assertThat(exception.getCode())
                                .isEqualTo(expected.getCode()));
    }

    @FunctionalInterface
    private interface ThrowingCallable {
        void call();
    }
}
