package com.flower.mall.security;

import com.flower.mall.common.enums.UserRole;
import com.flower.mall.config.AppProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import javax.crypto.Mac;
import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.UUID;

@Slf4j
@Service
public class JwtService {

    private static final int SIGNED_SESSION_MAX_LENGTH = 64;
    private static final int SIGNED_SESSION_NONCE_BYTES = 12;
    private static final int SIGNED_SESSION_SIGNATURE_BYTES = 16;

    private final SecretKey secretKey;
    private final AppProperties properties;
    private final SecureRandom secureRandom = new SecureRandom();

    public JwtService(AppProperties properties) {
        this.properties = properties;
        String configuredSecret = properties.getJwt().getSecret();
        if (!StringUtils.hasText(configuredSecret)) {
            byte[] generated = new byte[64];
            new SecureRandom().nextBytes(generated);
            this.secretKey = Keys.hmacShaKeyFor(generated);
            log.warn("JWT_SECRET 未配置，已生成临时密钥；重启后现有登录会话将失效");
            return;
        }
        byte[] secret = configuredSecret.getBytes(StandardCharsets.UTF_8);
        if (secret.length < 32) {
            throw new IllegalStateException("JWT secret must be at least 32 bytes long");
        }
        this.secretKey = Keys.hmacShaKeyFor(secret);
    }

    public TokenInfo generateToken(Long userId, String username, UserRole role) {
        String jti = UUID.randomUUID().toString().replace("-", "");
        Instant now = Instant.now();
        long expirationSeconds = properties.getJwt().getExpirationSeconds();
        Instant expiresAt = now.plusSeconds(expirationSeconds);
        String token = Jwts.builder()
                .id(jti)
                .subject(String.valueOf(userId))
                .claim("username", username)
                .claim("role", role.name())
                .issuer(properties.getJwt().getIssuer())
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiresAt))
                .signWith(secretKey)
                .compact();
        return new TokenInfo(token, jti, expiresAt, expirationSeconds);
    }

    public Claims parse(String token) {
        return Jwts.parser()
                .verifyWith(secretKey)
                .requireIssuer(properties.getJwt().getIssuer())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public long expirationSeconds() {
        return properties.getJwt().getExpirationSeconds();
    }

    public SignedSession issueSignedSession(String prefix, Duration ttl) {
        Instant expiresAt = Instant.now().plus(ttl);
        byte[] nonce = new byte[SIGNED_SESSION_NONCE_BYTES];
        secureRandom.nextBytes(nonce);
        String payload = prefix + "." + Long.toString(expiresAt.getEpochSecond(), 36)
                + "." + encodeUrl(nonce);
        String signature = encodeUrl(sign(payload));
        return new SignedSession(payload + "." + signature, expiresAt);
    }

    public boolean verifySignedSession(String prefix, String token) {
        if (token == null || token.length() > SIGNED_SESSION_MAX_LENGTH) {
            return false;
        }
        String[] parts = token.split("\\.", -1);
        if (parts.length != 4 || !parts[0].equals(prefix)) {
            return false;
        }
        try {
            long expiresAt = Long.parseLong(parts[1], 36);
            byte[] nonce = Base64.getUrlDecoder().decode(parts[2]);
            byte[] signature = Base64.getUrlDecoder().decode(parts[3]);
            if (nonce.length != SIGNED_SESSION_NONCE_BYTES
                    || signature.length != SIGNED_SESSION_SIGNATURE_BYTES
                    || expiresAt <= Instant.now().getEpochSecond()) {
                return false;
            }
            String payload = parts[0] + "." + parts[1] + "." + parts[2];
            return MessageDigest.isEqual(sign(payload), signature);
        } catch (IllegalArgumentException exception) {
            return false;
        }
    }

    private byte[] sign(String payload) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(secretKey);
            byte[] digest = mac.doFinal(("signed-session:" + payload)
                    .getBytes(StandardCharsets.UTF_8));
            byte[] truncated = new byte[SIGNED_SESSION_SIGNATURE_BYTES];
            System.arraycopy(digest, 0, truncated, 0, truncated.length);
            return truncated;
        } catch (Exception exception) {
            throw new IllegalStateException("Failed to sign session", exception);
        }
    }

    private static String encodeUrl(byte[] value) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(value);
    }

    public record TokenInfo(String token, String jti, Instant expiresAt, long expiresInSeconds) {
    }

    public record SignedSession(String token, Instant expiresAt) {
    }
}
