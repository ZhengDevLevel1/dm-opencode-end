package com.flower.mall.module.auth.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.flower.mall.common.enums.EmailCodeScene;
import com.flower.mall.common.enums.UserStatus;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.config.AppProperties;
import com.flower.mall.module.user.entity.User;
import com.flower.mall.module.user.mapper.UserMapper;
import jakarta.mail.internet.MimeMessage;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

/**
 * 邮箱验证码：负责验证码的生成、发送、校验与过期清理。
 * 启用 Redis 时验证码与发送频控保存在 Redis 中并通过 Lua 脚本原子操作，
 * 多个实例共享同一份状态；未启用或 Redis 不可用时回退为本机原子存储。
 */
@Slf4j
@Service
public class EmailCodeService {

    private static final Duration CODE_TTL = Duration.ofMinutes(5);
    private static final Duration SEND_INTERVAL = Duration.ofSeconds(60);
    private static final int MAX_ATTEMPTS = 5;
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String REDIS_KEY_PREFIX = "auth:email-code:";

    private static final DefaultRedisScript<Long> RESERVE_SEND_SCRIPT = redisScript("""
            if redis.call('EXISTS', KEYS[2]) == 1 then
              return 0
            end
            redis.call('SET', KEYS[1], ARGV[1] .. '|0|' .. ARGV[4], 'PX', ARGV[2])
            redis.call('SET', KEYS[2], ARGV[4], 'PX', ARGV[3])
            return 1
            """);

    private static final DefaultRedisScript<Long> VERIFY_CODE_SCRIPT = redisScript("""
            local value = redis.call('GET', KEYS[1])
            if not value then
              return -1
            end
            local code, failuresText, token = string.match(value, '^([^|]+)|([^|]+)|([^|]+)$')
            if not code then
              redis.call('DEL', KEYS[1])
              return -1
            end
            if code == ARGV[1] then
              redis.call('DEL', KEYS[1])
              return 1
            end
            local failures = (tonumber(failuresText) or 0) + 1
            if failures >= tonumber(ARGV[2]) then
              redis.call('DEL', KEYS[1])
            else
              local pttl = redis.call('PTTL', KEYS[1])
              if pttl > 0 then
                redis.call('SET', KEYS[1], code .. '|' .. tostring(failures) .. '|' .. token, 'PX', pttl)
              else
                redis.call('DEL', KEYS[1])
              end
            end
            return 0
            """);

    private static final DefaultRedisScript<Long> RELEASE_SEND_SCRIPT = redisScript("""
            local value = redis.call('GET', KEYS[1])
            local suffix = '|' .. ARGV[1]
            if value and string.sub(value, -string.len(suffix)) == suffix then
              redis.call('DEL', KEYS[1])
            end
            if redis.call('GET', KEYS[2]) == ARGV[1] then
              redis.call('DEL', KEYS[2])
            end
            return 1
            """);

    private final JavaMailSender mailSender;
    private final UserMapper userMapper;
    private final StringRedisTemplate redisTemplate;
    private final boolean redisEnabled;

    @Value("${spring.mail.username:}")
    private String from;

    private final Map<String, CodeEntry> codes = new ConcurrentHashMap<>();
    private final Map<String, CooldownEntry> cooldowns = new ConcurrentHashMap<>();
    private final Object memoryLock = new Object();
    private volatile long lastRedisWarningAt = 0L;

    public EmailCodeService(JavaMailSender mailSender, UserMapper userMapper,
                            StringRedisTemplate redisTemplate, AppProperties properties) {
        this.mailSender = mailSender;
        this.userMapper = userMapper;
        this.redisTemplate = redisTemplate;
        this.redisEnabled = properties.getRedis().isEnabled();
    }

    /**
     * 发送验证码。注册与更换邮箱场景要求邮箱未注册，登录与修改密码场景要求邮箱已注册且账号未禁用。
     */
    public void sendCode(String email, EmailCodeScene scene) {
        String normalized = normalize(email);
        assertSceneAllowed(normalized, scene);

        String key = cacheKey(normalized, scene);
        Instant now = Instant.now();
        String code = generateCode();
        String token = UUID.randomUUID().toString().replace("-", "");
        boolean shared = reserveSend(key, code, token, now);
        try {
            sendMail(normalized, scene, code);
        } catch (RuntimeException exception) {
            releaseSend(key, token, shared);
            throw exception;
        }
        cleanupExpired(now);
        log.info("邮箱验证码已发送: email={}, scene={}", normalized, scene);
    }

    /**
     * 校验并消费验证码；校验失败累计 5 次后验证码失效。
     */
    public void verifyAndConsume(String email, EmailCodeScene scene, String code) {
        String key = cacheKey(normalize(email), scene);
        String submitted = code == null ? "" : code.trim();
        if (redisEnabled) {
            try {
                Long result = redisTemplate.execute(VERIFY_CODE_SCRIPT, List.of(key),
                        submitted, String.valueOf(MAX_ATTEMPTS));
                if (result != null) {
                    if (result == 1L) {
                        return;
                    }
                    if (result == 0L || result == -1L) {
                        throw BusinessException.of(ErrorCode.EMAIL_CODE_INVALID);
                    }
                    throw new IllegalStateException("Unexpected email code script result: " + result);
                }
                warnRedisFallback(new IllegalStateException("Redis script returned null"));
            } catch (BusinessException exception) {
                throw exception;
            } catch (RuntimeException exception) {
                warnRedisFallback(exception);
            }
        }
        verifyInMemory(key, submitted);
    }

    /**
     * 按邮箱查找用户，邮箱匹配忽略大小写。
     */
    public User findUserByEmail(String email) {
        String normalized = normalize(email);
        if (!StringUtils.hasText(normalized)) {
            return null;
        }
        return userMapper.selectOne(Wrappers.<User>lambdaQuery()
                .eq(User::getEmail, normalized)
                .orderByAsc(User::getId)
                .last("LIMIT 1"));
    }

    private void assertSceneAllowed(String email, EmailCodeScene scene) {
        User user = findUserByEmail(email);
        if (scene == EmailCodeScene.REGISTER || scene == EmailCodeScene.CHANGE_EMAIL) {
            if (user != null) {
                throw BusinessException.of(ErrorCode.EMAIL_ALREADY_REGISTERED);
            }
            return;
        }
        if (user == null) {
            throw BusinessException.of(ErrorCode.EMAIL_NOT_REGISTERED);
        }
        if (!UserStatus.ENABLED.name().equals(user.getStatus())) {
            throw BusinessException.of(ErrorCode.USER_DISABLED);
        }
    }

    /**
     * 生成 6 位数字验证码，子类或测试可覆写。
     */
    protected String generateCode() {
        return String.format("%06d", RANDOM.nextInt(1_000_000));
    }

    private void sendMail(String email, EmailCodeScene scene, String code) {
        String action = sceneAction(scene);
        if (!StringUtils.hasText(from)) {
            log.error("验证码邮件发送失败: MAIL_USERNAME 未配置, email={}, scene={}", email, scene);
            throw BusinessException.of(ErrorCode.MAIL_SEND_FAILED);
        }
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(
                    message, false, StandardCharsets.UTF_8.name());
            helper.setFrom(from);
            helper.setTo(email);
            helper.setSubject("花屿 Bloom Isle " + action + "验证码");
            helper.setText(buildHtml(code, action), true);
            mailSender.send(message);
        } catch (Exception exception) {
            log.error("验证码邮件发送失败: email={}, scene={}", email, scene, exception);
            throw BusinessException.of(ErrorCode.MAIL_SEND_FAILED);
        }
    }

    private String buildHtml(String code, String action) {
        return """
                <div style="margin:0;padding:32px 16px;background:#f7f3f1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif;color:#3d2f2c;">
                  <div style="max-width:480px;margin:0 auto;padding:32px;background:#ffffff;border:1px solid #eadedb;border-radius:16px;">
                    <p style="margin:0;font-size:12px;letter-spacing:2px;color:#b06a72;">花屿 BLOOM ISLE</p>
                    <h1 style="margin:12px 0 0;font-size:20px;font-weight:600;">%s验证码</h1>
                    <p style="margin:12px 0 0;font-size:14px;line-height:1.7;color:#6b5b57;">你正在%s花屿 Bloom Isle 账号，请在 5 分钟内输入以下验证码完成验证：</p>
                    <div style="margin:24px 0;padding:16px;background:#faf3f2;border-radius:12px;text-align:center;font-size:30px;font-weight:600;letter-spacing:8px;color:#b04a56;">%s</div>
                    <p style="margin:0;font-size:12px;line-height:1.7;color:#8a7a76;">验证码 5 分钟内有效，请勿转发给他人。如非本人操作，请忽略本邮件，你的账号不会受到影响。</p>
                  </div>
                  <p style="max-width:480px;margin:16px auto 0;text-align:center;font-size:11px;color:#a39692;">此邮件由系统自动发送，请勿直接回复。</p>
                </div>
                """.formatted(action, action, code);
    }

    private String sceneAction(EmailCodeScene scene) {
        return switch (scene) {
            case LOGIN -> "登录";
            case REGISTER -> "注册";
            case CHANGE_PASSWORD -> "修改密码";
            case CHANGE_EMAIL -> "更换邮箱";
        };
    }

    @Scheduled(fixedDelay = 10, timeUnit = TimeUnit.MINUTES)
    public void cleanupExpiredCodes() {
        cleanupExpired(Instant.now());
    }

    private void cleanupExpired(Instant now) {
        synchronized (memoryLock) {
            codes.entrySet().removeIf(entry -> !entry.getValue().expiresAt().isAfter(now));
            cooldowns.entrySet().removeIf(entry -> !entry.getValue().until().isAfter(now));
        }
    }

    private boolean reserveSend(String key, String code, String token, Instant now) {
        if (redisEnabled) {
            try {
                Long result = redisTemplate.execute(RESERVE_SEND_SCRIPT,
                        List.of(key, cooldownKey(key)),
                        code,
                        String.valueOf(CODE_TTL.toMillis()),
                        String.valueOf(SEND_INTERVAL.toMillis()),
                        token);
                if (result == null || (result != 0L && result != 1L)) {
                    throw new IllegalStateException("Unexpected email code send script result: " + result);
                }
                if (result == 0L) {
                    throw BusinessException.of(ErrorCode.EMAIL_CODE_TOO_FREQUENT);
                }
                return true;
            } catch (BusinessException exception) {
                throw exception;
            } catch (RuntimeException exception) {
                warnRedisFallback(exception);
            }
        }
        synchronized (memoryLock) {
            CooldownEntry cooldown = cooldowns.get(key);
            if (cooldown != null && cooldown.until().isAfter(now)) {
                throw BusinessException.of(ErrorCode.EMAIL_CODE_TOO_FREQUENT);
            }
            codes.put(key, new CodeEntry(code, now.plus(CODE_TTL), 0, token));
            cooldowns.put(key, new CooldownEntry(token, now.plus(SEND_INTERVAL)));
        }
        return false;
    }

    private void releaseSend(String key, String token, boolean shared) {
        if (shared) {
            try {
                redisTemplate.execute(RELEASE_SEND_SCRIPT, List.of(key, cooldownKey(key)), token);
            } catch (RuntimeException exception) {
                warnRedisFallback(exception);
            }
            return;
        }
        synchronized (memoryLock) {
            CodeEntry codeEntry = codes.get(key);
            if (codeEntry != null && token.equals(codeEntry.token())) {
                codes.remove(key);
            }
            CooldownEntry cooldown = cooldowns.get(key);
            if (cooldown != null && token.equals(cooldown.token())) {
                cooldowns.remove(key);
            }
        }
    }

    private void verifyInMemory(String key, String submitted) {
        synchronized (memoryLock) {
            Instant now = Instant.now();
            CodeEntry entry = codes.get(key);
            if (entry == null || !entry.expiresAt().isAfter(now)) {
                codes.remove(key);
                throw BusinessException.of(ErrorCode.EMAIL_CODE_INVALID);
            }
            if (!codesMatch(entry.code(), submitted)) {
                int failures = entry.failures() + 1;
                if (failures >= MAX_ATTEMPTS) {
                    codes.remove(key);
                } else {
                    codes.put(key, new CodeEntry(entry.code(), entry.expiresAt(), failures, entry.token()));
                }
                throw BusinessException.of(ErrorCode.EMAIL_CODE_INVALID);
            }
            codes.remove(key);
        }
    }

    private boolean codesMatch(String expected, String submitted) {
        return MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.UTF_8),
                submitted.getBytes(StandardCharsets.UTF_8));
    }

    private void warnRedisFallback(RuntimeException exception) {
        long now = System.currentTimeMillis();
        if (now - lastRedisWarningAt > TimeUnit.MINUTES.toMillis(5)) {
            lastRedisWarningAt = now;
            log.warn("Redis 验证码存储不可用，已降级为本机存储: {}", exception.getMessage());
        }
    }

    private String cacheKey(String email, EmailCodeScene scene) {
        return REDIS_KEY_PREFIX + scene.name() + ":" + email;
    }

    private String cooldownKey(String key) {
        return key + ":cooldown";
    }

    private String normalize(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    private static DefaultRedisScript<Long> redisScript(String text) {
        DefaultRedisScript<Long> script = new DefaultRedisScript<>();
        script.setScriptText(text);
        script.setResultType(Long.class);
        return script;
    }

    private record CodeEntry(String code, Instant expiresAt, int failures, String token) {
    }

    private record CooldownEntry(String token, Instant until) {
    }
}
