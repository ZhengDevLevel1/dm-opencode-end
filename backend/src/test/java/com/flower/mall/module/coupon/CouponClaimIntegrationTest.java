package com.flower.mall.module.coupon;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.mall.module.coupon.entity.UserCoupon;
import com.flower.mall.module.coupon.mapper.UserCouponMapper;
import com.flower.mall.module.coupon.service.CouponDistributionService;
import com.flower.mall.module.user.entity.User;
import com.flower.mall.module.user.mapper.UserMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class CouponClaimIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserCouponMapper userCouponMapper;

    @Autowired
    private UserMapper userMapper;

    @Autowired
    private CouponDistributionService couponDistributionService;

    @Test
    void staffDistributesCouponsAndCustomerClaimsThem() throws Exception {
        String adminToken = login("admin", "admin123");
        String staffToken = login("staff", "staff123");
        String customerToken = login("customer", "customer123");
        long couponId = createCoupon(adminToken, "领取测试券", 50, 5);

        MvcResult created = mockMvc.perform(post("/api/staff/coupons/distributions")
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"couponId":%d,"title":"每日福利","audienceType":"SPECIFIED",
                                 "claimExpireMinutes":60,"quantity":2,"userIds":[3,4]}
                                """.formatted(couponId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.audienceType").value("SPECIFIED"))
                .andExpect(jsonPath("$.data.audienceTypeLabel").value("指定用户"))
                .andExpect(jsonPath("$.data.specifiedUsers.length()").value(2))
                .andExpect(jsonPath("$.data.specifiedUsers[0].username").value("customer"))
                .andExpect(jsonPath("$.data.specifiedUsers[1].username").value("alice"))
                .andExpect(jsonPath("$.data.recipientCount").value(2))
                .andExpect(jsonPath("$.data.issuedCount").value(2))
                .andExpect(jsonPath("$.data.quantity").value(2))
                .andExpect(jsonPath("$.data.claimedCount").value(0))
                .andReturn();
        long distributionId = read(created).path("data").path("id").asLong();

        MvcResult claimable = mockMvc.perform(get("/api/customer/coupons/claimable")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.couponId == " + couponId + ")]").isNotEmpty())
                .andReturn();
        long userCouponId = findUserCouponId(read(claimable).path("data"), couponId);

        mockMvc.perform(post("/api/customer/coupons/" + userCouponId + "/claim")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("UNUSED"))
                .andExpect(jsonPath("$.data.claimable").value(false))
                .andExpect(jsonPath("$.data.claimedAt").isNotEmpty());

        mockMvc.perform(post("/api/customer/coupons/" + userCouponId + "/claim")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(9410));

        mockMvc.perform(get("/api/customer/coupons/my")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.couponId == " + couponId + ")]").isNotEmpty());

        MvcResult distributions = mockMvc.perform(get("/api/staff/coupons/distributions")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode distributionNode = findByLong(read(distributions).path("data"), "id", distributionId);
        assertThat(distributionNode.path("claimedCount").asLong()).isEqualTo(1);
        assertThat(distributionNode.path("specifiedUsers").size()).isEqualTo(2);
        assertThat(distributionNode.path("specifiedUsers").get(0).path("username").asText())
                .isEqualTo("customer");
        assertThat(distributionNode.path("specifiedUsers").get(1).path("username").asText())
                .isEqualTo("alice");

        MvcResult stats = mockMvc.perform(get("/api/admin/coupons/stats")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode statsItem = findByLong(read(stats).path("data").path("items"), "couponId", couponId);
        assertThat(statsItem.path("issuedCount").asLong()).isEqualTo(2);
        assertThat(statsItem.path("claimedCount").asLong()).isEqualTo(1);

        mockMvc.perform(delete("/api/staff/coupons/distributions/" + distributionId)
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/customer/coupons/my/all")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.couponId == " + couponId + ")]").isNotEmpty());
    }

    @Test
    void duplicateDistributionOfSameCouponAppearsOnceWhileUnclaimed() throws Exception {
        String adminToken = login("admin", "admin123");
        String staffToken = login("staff", "staff123");
        String customerToken = login("customer", "customer123");
        long couponId = createCoupon(adminToken, "同类发放去重券", 0, 7);

        createDistribution(staffToken, couponId, "SPECIFIED", List.of(3L), 60);

        MvcResult firstClaimable = mockMvc.perform(get("/api/customer/coupons/claimable")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode firstCoupon = findByLong(read(firstClaimable).path("data"),
                "couponId", couponId);
        long firstUserCouponId = firstCoupon.path("id").asLong();

        createDistribution(staffToken, couponId, "SPECIFIED", List.of(3L), 60);

        MvcResult secondClaimable = mockMvc.perform(get("/api/customer/coupons/claimable")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode claimable = read(secondClaimable).path("data");
        long sameCouponCount = 0;
        for (JsonNode node : claimable) {
            if (node.path("couponId").asLong() == couponId) {
                sameCouponCount++;
            }
        }
        assertThat(sameCouponCount).isEqualTo(1);
        assertThat(findByLong(claimable, "couponId", couponId).path("id").asLong())
                .isEqualTo(firstUserCouponId);
    }

    @Test
    void couponDistributionQuantityIsCappedAtOneHundredMillion() throws Exception {
        String adminToken = login("admin", "admin123");
        String staffToken = login("staff", "staff123");
        String customerToken = login("customer", "customer123");
        long couponId = createCoupon(adminToken, "发放上限券", 0, 2);

        mockMvc.perform(get("/api/staff/coupons/quantity-limit")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.maxQuantity").value(100000000))
                .andExpect(jsonPath("$.data.maxOrderIssueQuantity").value(100000000));

        mockMvc.perform(post("/api/staff/coupons/distributions")
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"couponId":%d,"title":"超量发放","audienceType":"ALL",
                                 "claimExpireMinutes":60,"quantity":100000001}
                                """.formatted(couponId)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));

        mockMvc.perform(post("/api/staff/coupons/distributions")
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"couponId":%d,"title":"上限发放","audienceType":"ALL",
                                 "claimExpireMinutes":60,"quantity":100000000}
                                """.formatted(couponId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.quantity").value(100000000))
                .andExpect(jsonPath("$.data.issuedCount").value(100000000));

        MvcResult claimable = mockMvc.perform(get("/api/customer/coupons/claimable")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode customerCoupon = findByLong(read(claimable).path("data"), "couponId", couponId);
        assertThat(customerCoupon.path("totalQuantity").asLong()).isEqualTo(100000000L);
        assertThat(customerCoupon.path("remainingQuantity").asLong()).isEqualTo(100000000L);
    }

    @Test
    void sharedDistributionStockStopsAfterQuantityReached() throws Exception {
        String adminToken = login("admin", "admin123");
        String staffToken = login("staff", "staff123");
        String customerToken = login("customer", "customer123");
        String aliceToken = login("alice", "alice123");
        long couponId = createCoupon(adminToken, "库存共享券", 0, 4);

        MvcResult created = createDistribution(staffToken, couponId, "SPECIFIED",
                List.of(3L, 4L), 60);
        long distributionId = read(created).path("data").path("id").asLong();
        assertThat(read(created).path("data").path("quantity").asInt()).isEqualTo(1);
        assertThat(read(created).path("data").path("recipientCount").asLong()).isEqualTo(2);
        assertThat(read(created).path("data").path("issuedCount").asLong()).isEqualTo(1);

        MvcResult customerClaimable = mockMvc.perform(get("/api/customer/coupons/claimable")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode customerCoupon = findByLong(read(customerClaimable).path("data"),
                "couponId", couponId);
        assertThat(customerCoupon.path("totalQuantity").asLong()).isEqualTo(1);
        assertThat(customerCoupon.path("remainingQuantity").asLong()).isEqualTo(1);

        MvcResult aliceClaimable = mockMvc.perform(get("/api/customer/coupons/claimable")
                        .header("Authorization", bearer(aliceToken)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode aliceCoupon = findByLong(read(aliceClaimable).path("data"),
                "couponId", couponId);
        long aliceUserCouponId = aliceCoupon.path("id").asLong();
        assertThat(aliceCoupon.path("totalQuantity").asLong()).isEqualTo(1);
        assertThat(aliceCoupon.path("remainingQuantity").asLong()).isEqualTo(1);

        mockMvc.perform(post("/api/customer/coupons/" + customerCoupon.path("id").asLong() + "/claim")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("UNUSED"));

        mockMvc.perform(get("/api/customer/coupons/claimable")
                        .header("Authorization", bearer(aliceToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.couponId == " + couponId + ")]").isEmpty());

        mockMvc.perform(post("/api/customer/coupons/" + aliceUserCouponId + "/claim")
                        .header("Authorization", bearer(aliceToken)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(9413));

        MvcResult distributions = mockMvc.perform(get("/api/staff/coupons/distributions")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode distribution = findByLong(read(distributions).path("data"),
                "id", distributionId);
        assertThat(distribution.path("claimedCount").asLong()).isEqualTo(1);
    }

    @Test
    void expiredClaimIsRejected() throws Exception {
        String adminToken = login("admin", "admin123");
        String staffToken = login("staff", "staff123");
        String customerToken = login("customer", "customer123");
        long couponId = createCoupon(adminToken, "过期领取券", 0, 3);
        createDistribution(staffToken, couponId, "SPECIFIED", List.of(3L), 1);

        MvcResult claimable = mockMvc.perform(get("/api/customer/coupons/claimable")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andReturn();
        long userCouponId = findUserCouponId(read(claimable).path("data"), couponId);
        UserCoupon userCoupon = userCouponMapper.selectById(userCouponId);
        userCoupon.setClaimExpireAt(LocalDateTime.now().minusMinutes(1));
        userCouponMapper.updateById(userCoupon);

        mockMvc.perform(post("/api/customer/coupons/" + userCouponId + "/claim")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(9409));

        mockMvc.perform(get("/api/customer/coupons/claimable")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.couponId == " + couponId + ")]").isEmpty());

        assertThat(userCouponMapper.selectById(userCouponId).getStatus()).isEqualTo("EXPIRED");
    }

    @Test
    void claimableExcludesUserCouponExpiredByValidity() throws Exception {
        String adminToken = login("admin", "admin123");
        String staffToken = login("staff", "staff123");
        String customerToken = login("customer", "customer123");
        long couponId = createCoupon(adminToken, "有效期已过领取券", 0, 3);
        createDistribution(staffToken, couponId, "SPECIFIED", List.of(3L), 60);

        MvcResult claimable = mockMvc.perform(get("/api/customer/coupons/claimable")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andReturn();
        long userCouponId = findUserCouponId(read(claimable).path("data"), couponId);
        UserCoupon userCoupon = userCouponMapper.selectById(userCouponId);
        userCoupon.setValidTo(LocalDateTime.now().minusMinutes(1));
        userCouponMapper.updateById(userCoupon);

        mockMvc.perform(get("/api/customer/coupons/claimable")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.couponId == " + couponId + ")]").isEmpty());

        mockMvc.perform(post("/api/customer/coupons/" + userCouponId + "/claim")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(9409));
        assertThat(userCouponMapper.selectById(userCouponId).getStatus()).isEqualTo("EXPIRED");
    }

    @Test
    void expiredUnclaimedCouponDoesNotBlockNewDistribution() throws Exception {
        String adminToken = login("admin", "admin123");
        String staffToken = login("staff", "staff123");
        long couponId = createCoupon(adminToken, "重发测试券", 0, 9);
        MvcResult first = createDistribution(staffToken, couponId, "SPECIFIED", List.of(3L), 60);
        long firstDistributionId = read(first).path("data").path("id").asLong();

        List<UserCoupon> initial = userCouponMapper.selectList(
                com.baomidou.mybatisplus.core.toolkit.Wrappers.<UserCoupon>lambdaQuery()
                        .eq(UserCoupon::getDistributionId, firstDistributionId)
                        .eq(UserCoupon::getUserId, 3L));
        assertThat(initial).hasSize(1);
        UserCoupon expired = initial.get(0);
        expired.setClaimExpireAt(LocalDateTime.now().minusMinutes(1));
        userCouponMapper.updateById(expired);

        MvcResult second = createDistribution(staffToken, couponId, "SPECIFIED", List.of(3L), 60);
        long secondDistributionId = read(second).path("data").path("id").asLong();
        List<UserCoupon> issued = userCouponMapper.selectList(
                com.baomidou.mybatisplus.core.toolkit.Wrappers.<UserCoupon>lambdaQuery()
                        .eq(UserCoupon::getDistributionId, secondDistributionId)
                        .eq(UserCoupon::getUserId, 3L));
        assertThat(issued).hasSize(1);
        assertThat(issued.get(0).getStatus()).isEqualTo("UNCLAIMED");
        assertThat(issued.get(0).getClaimExpireAt()).isAfter(LocalDateTime.now());
    }

    @Test
    void claimAllClaimsEveryPendingCoupon() throws Exception {
        String adminToken = login("admin", "admin123");
        String staffToken = login("staff", "staff123");
        String customerToken = login("customer", "customer123");
        long firstCoupon = createCoupon(adminToken, "一键领取券A", 0, 2);
        long secondCoupon = createCoupon(adminToken, "一键领取券B", 0, 4);
        createDistribution(staffToken, firstCoupon, "SPECIFIED", List.of(3L), 60);
        createDistribution(staffToken, secondCoupon, "SPECIFIED", List.of(3L), 60);

        MvcResult pendingCoupons = mockMvc.perform(get("/api/customer/coupons/claimable")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode pendingFirst = findByLong(read(pendingCoupons).path("data"), "couponId", firstCoupon);
        assertThat(pendingFirst.path("totalQuantity").asLong()).isEqualTo(1);
        assertThat(pendingFirst.path("remainingQuantity").asLong()).isEqualTo(1);

        mockMvc.perform(post("/api/customer/coupons/claim-all")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.couponId == " + firstCoupon + ")]").isNotEmpty())
                .andExpect(jsonPath("$.data[?(@.couponId == " + secondCoupon + ")]").isNotEmpty());

        mockMvc.perform(get("/api/customer/coupons/claimable")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(0));

        MvcResult myCoupons = mockMvc.perform(get("/api/customer/coupons/my/all")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode claimedFirst = findByLong(read(myCoupons).path("data"), "couponId", firstCoupon);
        assertThat(claimedFirst.path("status").asText()).isEqualTo("UNUSED");
        assertThat(claimedFirst.path("totalQuantity").asLong()).isEqualTo(1);
        assertThat(claimedFirst.path("remainingQuantity").asLong()).isZero();
        assertThat(findByLong(read(myCoupons).path("data"), "couponId", secondCoupon)
                .path("status").asText()).isEqualTo("UNUSED");
    }

    @Test
    void adminCanClaimAndViewOwnCoupons() throws Exception {
        String adminToken = login("admin", "admin123");
        String staffToken = login("staff", "staff123");
        long couponId = createCoupon(adminToken, "管理员领取测试券", 0, 6);
        createDistribution(staffToken, couponId, "SPECIFIED", List.of(1L), 60);

        mockMvc.perform(get("/api/staff/coupons/customers")
                        .param("keyword", "admin")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.id == 1)]").isNotEmpty());

        MvcResult claimable = mockMvc.perform(get("/api/customer/coupons/claimable")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.couponId == " + couponId + ")]").isNotEmpty())
                .andReturn();
        long userCouponId = findUserCouponId(read(claimable).path("data"), couponId);

        mockMvc.perform(post("/api/customer/coupons/" + userCouponId + "/claim")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("UNUSED"))
                .andExpect(jsonPath("$.data.claimable").value(false));

        mockMvc.perform(get("/api/customer/coupons/my")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.couponId == " + couponId + ")]").isNotEmpty());

        mockMvc.perform(get("/api/customer/coupons/my/all")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.couponId == " + couponId + ")]").isNotEmpty());

        mockMvc.perform(get("/api/customer/coupons/claimable")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk());
    }

    @Test
    void staffCanBeTargetedAndClaimCouponsAlongsideAdminAndCustomer() throws Exception {
        String adminToken = login("admin", "admin123");
        String staffToken = login("staff", "staff123");
        String customerToken = login("customer", "customer123");
        long couponId = createCoupon(adminToken, "多角色定向测试券", 0, 5);

        MvcResult customers = mockMvc.perform(get("/api/staff/coupons/customers")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode userList = read(customers).path("data");
        assertThat(findByText(userList, "username", "staff").path("role").asText())
                .isEqualTo("STAFF");
        assertThat(findByText(userList, "username", "staff").path("roleLabel").asText())
                .isEqualTo("店员");
        assertThat(findByText(userList, "username", "admin").path("roleLabel").asText())
                .isEqualTo("运营管理员");
        assertThat(findByText(userList, "username", "customer").path("roleLabel").asText())
                .isEqualTo("消费者");

        MvcResult created = mockMvc.perform(post("/api/staff/coupons/distributions")
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"couponId":%d,"title":"多角色定向发放","audienceType":"SPECIFIED",
                                 "claimExpireMinutes":60,"quantity":3,"userIds":[2,1,3]}
                                """.formatted(couponId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.specifiedUsers.length()").value(3))
                .andExpect(jsonPath("$.data.recipientCount").value(3))
                .andExpect(jsonPath("$.data.issuedCount").value(3))
                .andExpect(jsonPath("$.data.claimExpireMinutes").value(60))
                .andReturn();
        JsonNode specifiedUsers = read(created).path("data").path("specifiedUsers");
        assertThat(findByText(specifiedUsers, "username", "staff").path("id").asLong())
                .isEqualTo(2L);
        assertThat(findByText(specifiedUsers, "username", "admin").path("id").asLong())
                .isEqualTo(1L);
        assertThat(findByText(specifiedUsers, "username", "customer").path("id").asLong())
                .isEqualTo(3L);

        for (String token : List.of(adminToken, staffToken, customerToken)) {
            MvcResult claimable = mockMvc.perform(get("/api/customer/coupons/claimable")
                            .header("Authorization", bearer(token)))
                    .andExpect(status().isOk())
                    .andReturn();
            long userCouponId = findUserCouponId(read(claimable).path("data"), couponId);
            mockMvc.perform(post("/api/customer/coupons/" + userCouponId + "/claim")
                            .header("Authorization", bearer(token)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.status").value("UNUSED"));
        }
    }

    @Test
    void claimedCouponSnapshotSurvivesTemplateEdit() throws Exception {
        String adminToken = login("admin", "admin123");
        String staffToken = login("staff", "staff123");
        String customerToken = login("customer", "customer123");
        MvcResult couponCreated = mockMvc.perform(post("/api/admin/coupons")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"快照原券","thresholdAmount":100,"discountAmount":10,
                                 "scopeType":"ALL","validFrom":"2099-03-01T00:00:00",
                                 "validTo":"2099-03-31T00:00:00"}
                                """))
                .andExpect(status().isOk())
                .andReturn();
        long couponId = read(couponCreated).path("data").path("id").asLong();
        MvcResult distributionCreated = createDistribution(
                staffToken, couponId, "SPECIFIED", List.of(3L), 60);
        long distributionId = read(distributionCreated).path("data").path("id").asLong();

        MvcResult claimable = mockMvc.perform(get("/api/customer/coupons/claimable")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andReturn();
        long userCouponId = findUserCouponId(read(claimable).path("data"), couponId);
        mockMvc.perform(post("/api/customer/coupons/" + userCouponId + "/claim")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/admin/coupons/" + couponId)
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"快照改名券","thresholdAmount":200,"discountAmount":20,
                                 "scopeType":"ALL","status":"ENABLED",
                                 "validFrom":"2099-04-01T00:00:00","validTo":"2099-04-30T00:00:00"}
                                """))
                .andExpect(status().isOk());

        MvcResult myCoupons = mockMvc.perform(get("/api/customer/coupons/my/all")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode snapshot = findByLong(read(myCoupons).path("data"), "couponId", couponId);
        assertThat(snapshot.path("name").asText()).isEqualTo("快照原券");
        assertThat(snapshot.path("thresholdAmount").decimalValue())
                .isEqualByComparingTo("100.00");
        assertThat(snapshot.path("discountAmount").decimalValue())
                .isEqualByComparingTo("10.00");
        assertThat(snapshot.path("validFrom").asText()).startsWith("2099-03-01T00:00:00");
        assertThat(snapshot.path("validTo").asText()).startsWith("2099-03-31T00:00:00");

        MvcResult distributions = mockMvc.perform(get("/api/staff/coupons/distributions")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode distribution = findByLong(read(distributions).path("data"),
                "id", distributionId);
        assertThat(distribution.path("couponName").asText()).isEqualTo("快照原券");
        assertThat(distribution.path("thresholdAmount").decimalValue())
                .isEqualByComparingTo("100.00");
        assertThat(distribution.path("discountAmount").decimalValue())
                .isEqualByComparingTo("10.00");
        assertThat(distribution.path("validFrom").asText())
                .startsWith("2099-03-01T00:00:00");
        assertThat(distribution.path("validTo").asText())
                .startsWith("2099-03-31T00:00:00");
    }

    @Test
    void newUserAudienceCouponsAreIssuedOnceAndRemovedOnDelete() throws Exception {
        String adminToken = login("admin", "admin123");
        String staffToken = login("staff", "staff123");
        long couponId = createCoupon(adminToken, "新客专享券", 0, 8);
        MvcResult distribution = createDistribution(staffToken, couponId, "NEW", List.of(), 30);
        long distributionId = read(distribution).path("data").path("id").asLong();

        User user = new User();
        user.setUsername("claimnew");
        user.setPassword("not-used");
        user.setNickname("新客");
        user.setEmail("claimnew@flower.local");
        user.setRole("CUSTOMER");
        user.setStatus("ENABLED");
        userMapper.insert(user);

        couponDistributionService.issueNewUserCoupons(user.getId());
        List<UserCoupon> issued = userCouponMapper.selectList(
                com.baomidou.mybatisplus.core.toolkit.Wrappers.<UserCoupon>lambdaQuery()
                        .eq(UserCoupon::getUserId, user.getId())
                        .eq(UserCoupon::getCouponId, couponId));
        assertThat(issued).hasSize(1);
        assertThat(issued.get(0).getStatus()).isEqualTo("UNCLAIMED");
        assertThat(issued.get(0).getDistributionId()).isEqualTo(distributionId);
        assertThat(issued.get(0).getClaimExpireAt()).isNotNull();

        couponDistributionService.issueNewUserCoupons(user.getId());
        assertThat(userCouponMapper.selectCount(
                com.baomidou.mybatisplus.core.toolkit.Wrappers.<UserCoupon>lambdaQuery()
                        .eq(UserCoupon::getUserId, user.getId())
                        .eq(UserCoupon::getCouponId, couponId))).isEqualTo(1);

        couponDistributionService.delete(distributionId);
        assertThat(userCouponMapper.selectCount(
                com.baomidou.mybatisplus.core.toolkit.Wrappers.<UserCoupon>lambdaQuery()
                        .eq(UserCoupon::getUserId, user.getId()))).isZero();
    }

    @Test
    void announcementBoardIsPublicAndAdminManaged() throws Exception {
        String adminToken = login("admin", "admin123");
        String customerToken = login("customer", "customer123");

        MvcResult created = mockMvc.perform(post("/api/admin/announcements")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"测试公告：满199免配送费","summary":"测试摘要",
                                 "content":"测试公告正文\\n第二段","category":"delivery",
                                 "pinned":true,"hot":false,"enabled":true}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("测试公告：满199免配送费"))
                .andExpect(jsonPath("$.data.category").value("delivery"))
                .andExpect(jsonPath("$.data.pinned").value(true))
                .andExpect(jsonPath("$.data.views").value(0))
                .andReturn();
        long announcementId = read(created).path("data").path("id").asLong();

        mockMvc.perform(get("/api/public/announcements"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].id").value(announcementId))
                .andExpect(jsonPath("$.data[0].title").value("测试公告：满199免配送费"))
                .andExpect(jsonPath("$.data[0].content").value("测试公告正文\n第二段"))
                .andExpect(jsonPath("$.data[0].enabled").value(true));

        mockMvc.perform(post("/api/public/announcements/" + announcementId + "/view"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value(1));

        mockMvc.perform(put("/api/admin/announcements/" + announcementId)
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"测试公告（已更新）","summary":"更新摘要",
                                 "content":"更新后的公告正文","category":"store",
                                 "pinned":false,"hot":true,"enabled":false}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("测试公告（已更新）"))
                .andExpect(jsonPath("$.data.enabled").value(false));

        mockMvc.perform(get("/api/public/announcements"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(0));

        mockMvc.perform(post("/api/admin/announcements")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"越权公告","content":"越权正文","category":"store",
                                 "pinned":false,"hot":false,"enabled":true}
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/admin/announcements")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"非法分类公告","content":"正文","category":"unknown",
                                 "pinned":false,"hot":false,"enabled":true}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(delete("/api/admin/announcements/" + announcementId)
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk());
    }

    @Test
    void customerServiceSupportsImageMessages() throws Exception {
        String customerToken = login("customer", "customer123");
        String staffToken = login("staff", "staff123");

        MvcResult imageOnly = mockMvc.perform(post("/api/customer/service/messages")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"imageUrl":"https://example.com/consult.png"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.messages[0].imageUrl")
                        .value("https://example.com/consult.png"))
                .andExpect(jsonPath("$.data.messages[0].content").value(""))
                .andReturn();
        long conversationId = read(imageOnly).path("data").path("conversation").path("id").asLong();

        mockMvc.perform(post("/api/customer/service/messages")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"content":"请参考这张图","imageUrl":"https://example.com/detail.png"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.messages[1].content").value("请参考这张图"))
                .andExpect(jsonPath("$.data.messages[1].imageUrl")
                        .value("https://example.com/detail.png"));

        mockMvc.perform(post("/api/customer/service/messages")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"content":"   "}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/staff/service/conversations/" + conversationId + "/lock")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/staff/service/conversations/" + conversationId + "/messages")
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"imageUrl":"https://example.com/reply.png"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.messages[2].imageUrl")
                        .value("https://example.com/reply.png"))
                .andExpect(jsonPath("$.data.messages[2].content").value(""));

        mockMvc.perform(get("/api/staff/service/conversations")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].lastMessagePreview").value("[图片]"));
    }

    private long createCoupon(String adminToken, String name, int threshold, int discount)
            throws Exception {
        MvcResult result = mockMvc.perform(post("/api/admin/coupons")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"%s","thresholdAmount":%d,"discountAmount":%d,
                                 "scopeType":"ALL"}
                                """.formatted(name, threshold, discount)))
                .andExpect(status().isOk())
                .andReturn();
        return read(result).path("data").path("id").asLong();
    }

    private MvcResult createDistribution(String staffToken, long couponId, String audience,
                                         List<Long> userIds, int claimMinutes) throws Exception {
        String ids = userIds.stream().map(String::valueOf)
                .collect(java.util.stream.Collectors.joining(","));
        return mockMvc.perform(post("/api/staff/coupons/distributions")
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"couponId":%d,"title":"发放测试","audienceType":"%s",
                                 "claimExpireMinutes":%d,"userIds":[%s]}
                                """.formatted(couponId, audience, claimMinutes, ids)))
                .andExpect(status().isOk())
                .andReturn();
    }

    private long findUserCouponId(JsonNode data, long couponId) {
        return findByLong(data, "couponId", couponId).path("id").asLong();
    }

    private JsonNode findByLong(JsonNode data, String field, long value) {
        for (JsonNode node : data) {
            if (node.path(field).asLong() == value) {
                return node;
            }
        }
        throw new AssertionError("未找到记录: " + field + "=" + value);
    }

    private JsonNode findByText(JsonNode data, String field, String value) {
        for (JsonNode node : data) {
            if (value.equals(node.path(field).asText())) {
                return node;
            }
        }
        throw new AssertionError("未找到记录: " + field + "=" + value);
    }

    private String login(String username, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/common/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s","password":"%s"}
                                """.formatted(username, password)))
                .andExpect(status().isOk())
                .andReturn();
        return read(result).path("data").path("token").asText();
    }

    private JsonNode read(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }
}
