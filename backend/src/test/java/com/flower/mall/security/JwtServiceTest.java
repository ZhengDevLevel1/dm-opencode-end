package com.flower.mall.security;

import com.flower.mall.config.AppProperties;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class JwtServiceTest {

    @Test
    void rejectsMissingOrBlankSecret() {
        AppProperties properties = new AppProperties();

        assertThrows(IllegalStateException.class, () -> new JwtService(properties));

        properties.getJwt().setSecret("   ");
        assertThrows(IllegalStateException.class, () -> new JwtService(properties));
    }

    @Test
    void rejectsSecretShorterThanThirtyTwoBytes() {
        AppProperties properties = new AppProperties();
        properties.getJwt().setSecret("too-short-secret");

        IllegalStateException error = assertThrows(IllegalStateException.class, () -> new JwtService(properties));
        assertEquals("JWT secret must be at least 32 bytes long", error.getMessage());
    }

    @Test
    void signsAndParsesTokensWithConfiguredSecret() {
        AppProperties properties = new AppProperties();
        properties.getJwt().setSecret("0123456789abcdef0123456789abcdef");
        JwtService jwtService = new JwtService(properties);

        JwtService.TokenInfo token = jwtService.generateToken(3L, "customer", com.flower.mall.common.enums.UserRole.CUSTOMER);

        assertEquals("customer", jwtService.parse(token.token()).get("username", String.class));
    }
}
