package com.flower.mall.module.auth.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.mall.module.coupon.entity.UserCoupon;
import com.flower.mall.module.coupon.mapper.UserCouponMapper;
import com.flower.mall.module.user.entity.User;
import com.flower.mall.module.user.mapper.UserMapper;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.Properties;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.doReturn;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AuthEmailCodeIntegrationTest {

    private static final String CODE = "246810";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserMapper userMapper;

    @Autowired
    private UserCouponMapper userCouponMapper;

    @MockBean
    private JavaMailSender mailSender;

    @SpyBean
    private EmailCodeService emailCodeService;

    @BeforeEach
    void setUp() {
        doReturn(new MimeMessage(Session.getInstance(new Properties())))
                .when(mailSender).createMimeMessage();
        doReturn(CODE).when(emailCodeService).generateCode();
    }

    @Test
    void registerWithEmailCode() throws Exception {
        mockMvc.perform(post("/api/common/auth/email-code")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"newbie@flower.test","scene":"REGISTER"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200));

        // 60 秒内重复发送会被频控拦截
        mockMvc.perform(post("/api/common/auth/email-code")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"newbie@flower.test","scene":"REGISTER"}
                                """))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value(1007));

        mockMvc.perform(post("/api/common/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"newbie","password":"newbie123",
                                 "email":"newbie@flower.test","emailCode":"000000"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1006));

        mockMvc.perform(post("/api/common/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"newbie","password":"newbie123",
                                 "email":"newbie@flower.test","emailCode":"246810"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.token").isNotEmpty())
                .andExpect(jsonPath("$.data.user.username").value("newbie"))
                .andExpect(jsonPath("$.data.user.email").value("newbie@flower.test"))
                .andExpect(jsonPath("$.data.user.role").value("CUSTOMER"));

        MvcResult loginResult = mockMvc.perform(post("/api/common/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"newbie","password":"newbie123"}
                                """))
                .andExpect(status().isOk())
                .andReturn();
        String token = objectMapper.readTree(loginResult.getResponse().getContentAsString())
                .path("data").path("token").asText();
        mockMvc.perform(get("/api/common/preferences")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.mode").value("light"))
                .andExpect(jsonPath("$.data.palette").value("default"))
                .andExpect(jsonPath("$.data.accent").value("emerald"))
                .andExpect(jsonPath("$.data.customAccent").value("#38bdf8"))
                .andExpect(jsonPath("$.data.fontFamily").value("default"))
                .andExpect(jsonPath("$.data.fontSize").value(14.0))
                .andExpect(jsonPath("$.data.radius").value("comfortable"))
                .andExpect(jsonPath("$.data.density").value("comfortable"))
                .andExpect(jsonPath("$.data.sidebarStyle").value("panel"))
                .andExpect(jsonPath("$.data.scale").value(0.999))
                .andExpect(jsonPath("$.data.highContrast").value(true))
                .andExpect(jsonPath("$.data.background").value("gradient"))
                .andExpect(jsonPath("$.data.backgroundOpacity").value(0.844))
                .andExpect(jsonPath("$.data.backgroundBlur").value(0))
                .andExpect(jsonPath("$.data.componentOpacity").value(0.999));

        // 邮箱已完成注册后不能再发送注册验证码
        mockMvc.perform(post("/api/common/auth/email-code")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"newbie@flower.test","scene":"REGISTER"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(1009));
    }

    @Test
    void registerIssuesNewUserDistributionCoupons() throws Exception {
        String adminToken = login("admin", "admin123");
        String staffToken = login("staff", "staff123");
        long couponId = createCoupon(adminToken, "注册新客券");
        long distributionId = createNewUserDistribution(staffToken, couponId);

        mockMvc.perform(post("/api/common/auth/email-code")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"newcoupon@flower.test","scene":"REGISTER"}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/common/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"newcoupon","password":"newcoupon123",
                                 "email":"newcoupon@flower.test","emailCode":"246810"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.user.username").value("newcoupon"));

        User user = userMapper.selectOne(Wrappers.<User>lambdaQuery()
                .eq(User::getUsername, "newcoupon"));
        assertThat(user).isNotNull();
        List<UserCoupon> issued = userCouponMapper.selectList(Wrappers.<UserCoupon>lambdaQuery()
                .eq(UserCoupon::getUserId, user.getId())
                .eq(UserCoupon::getCouponId, couponId));
        assertThat(issued).hasSize(1);
        assertThat(issued.get(0).getStatus()).isEqualTo("UNCLAIMED");
        assertThat(issued.get(0).getDistributionId()).isEqualTo(distributionId);
    }

    @Test
    void loginWithEmailCode() throws Exception {
        mockMvc.perform(post("/api/common/auth/email-code")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"customer@flower.local","scene":"LOGIN"}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/common/auth/login/email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"customer@flower.local","code":"111111"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1006));

        mockMvc.perform(post("/api/common/auth/login/email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"customer@flower.local","code":"246810"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.token").isNotEmpty())
                .andExpect(jsonPath("$.data.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.data.user.username").value("customer"));
    }

    @Test
    void changePasswordWithEmailCode() throws Exception {
        String token = login("customer", "customer123");

        // 既没有原密码也没有验证码时拒绝
        mockMvc.perform(put("/api/common/auth/password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"newPassword":"customer456"}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/common/auth/email-code")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"customer@flower.local","scene":"CHANGE_PASSWORD"}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/common/auth/password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"newPassword":"customer456","emailCode":"000000"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1006));

        mockMvc.perform(put("/api/common/auth/password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"newPassword":"customer456","emailCode":"246810"}
                                """))
                .andExpect(status().isOk());

        // 新密码可以正常登录
        login("customer", "customer456");
    }

    @Test
    void changeEmailWithVerificationCode() throws Exception {
        String token = login("customer", "customer123");

        // 目标邮箱已被其他账号占用时不能发送验证码
        mockMvc.perform(post("/api/common/auth/email-code")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"alice@flower.local","scene":"CHANGE_EMAIL"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(1009));

        mockMvc.perform(post("/api/common/auth/email-code")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"customer-new@flower.test","scene":"CHANGE_EMAIL"}
                                """))
                .andExpect(status().isOk());

        // 缺少验证码时拒绝修改
        mockMvc.perform(put("/api/common/auth/me")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"customer-new@flower.test"}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/common/auth/me")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"customer-new@flower.test","emailCode":"000000"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(1006));

        mockMvc.perform(put("/api/common/auth/me")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"customer-new@flower.test","emailCode":"246810"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email").value("customer-new@flower.test"));
    }

    @Test
    void emailSceneChecks() throws Exception {
        mockMvc.perform(post("/api/common/auth/email-code")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"nobody@flower.test","scene":"LOGIN"}
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(1008));

        mockMvc.perform(post("/api/common/auth/email-code")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"disabled@flower.local","scene":"LOGIN"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(1004));

        mockMvc.perform(post("/api/common/auth/login/email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"nobody@flower.test","code":"246810"}
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(1008));
    }

    private long createCoupon(String adminToken, String name) throws Exception {
        String body = mockMvc.perform(post("/api/admin/coupons")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"%s","thresholdAmount":0,"discountAmount":8,
                                 "scopeType":"ALL"}
                                """.formatted(name)))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString(StandardCharsets.UTF_8);
        return objectMapper.readTree(body).path("data").path("id").asLong();
    }

    private long createNewUserDistribution(String staffToken, long couponId) throws Exception {
        String body = mockMvc.perform(post("/api/staff/coupons/distributions")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"couponId":%d,"title":"注册新客发放","audienceType":"NEW",
                                 "claimExpireMinutes":30,"userIds":[]}
                                """.formatted(couponId)))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString(StandardCharsets.UTF_8);
        JsonNode data = objectMapper.readTree(body).path("data");
        return data.path("id").asLong();
    }

    private String login(String username, String password) throws Exception {
        String body = mockMvc.perform(post("/api/common/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("username", username, "password", password))))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        return objectMapper.readTree(body).path("data").path("token").asText();
    }
}
