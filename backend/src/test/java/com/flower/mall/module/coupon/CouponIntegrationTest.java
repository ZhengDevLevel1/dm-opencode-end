package com.flower.mall.module.coupon;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.mall.module.coupon.entity.UserCoupon;
import com.flower.mall.module.coupon.mapper.UserCouponMapper;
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
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class CouponIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserCouponMapper userCouponMapper;

    @Test
    void adminCanManageCouponsAndCustomersOnlySeeTheirOwn() throws Exception {
        String adminToken = login("admin", "admin123");
        String customerToken = login("customer", "customer123");
        String staffToken = login("staff", "staff123");

        mockMvc.perform(get("/api/admin/coupons")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(403));

        mockMvc.perform(get("/api/admin/coupons")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(3));

        mockMvc.perform(get("/api/customer/coupons/my")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].name").value("新客立减20元券"))
                .andExpect(jsonPath("$.data[0].thresholdAmount").value(99.00))
                .andExpect(jsonPath("$.data[0].discountAmount").value(20.00))
                .andExpect(jsonPath("$.data[0].scopeType").value("ALL"));

        mockMvc.perform(post("/api/admin/coupons")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"缺少商品的范围券","thresholdAmount":100,"discountAmount":15,
                                 "scopeType":"PRODUCT","productIds":[]}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(9406));

        MvcResult created = mockMvc.perform(post("/api/admin/coupons")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"玫瑰满100减15","thresholdAmount":100,"discountAmount":15,
                                 "scopeType":"PRODUCT","productIds":[1,16],
                                 "validFrom":"2099-01-01T00:00:00","validTo":"2099-02-01T00:00:00"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("玫瑰满100减15"))
                .andExpect(jsonPath("$.data.scopeTypeLabel").value("指定商品"))
                .andExpect(jsonPath("$.data.productIds[0]").value(1))
                .andExpect(jsonPath("$.data.productNames.length()").value(2))
                .andReturn();
        long couponId = read(created).path("data").path("id").asLong();

        mockMvc.perform(put("/api/admin/coupons/" + couponId)
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"玫瑰满109减19","thresholdAmount":109,"discountAmount":19,
                                 "scopeType":"PRODUCT","productIds":[1],
                                 "status":"DISABLED"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("玫瑰满109减19"))
                .andExpect(jsonPath("$.data.status").value("DISABLED"))
                .andExpect(jsonPath("$.data.productIds.length()").value(1));

        mockMvc.perform(put("/api/admin/coupons/" + couponId + "/status")
                        .header("Authorization", bearer(adminToken))
                        .param("status", "ENABLED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ENABLED"));

        mockMvc.perform(put("/api/admin/coupons/" + couponId + "/status")
                        .header("Authorization", bearer(adminToken))
                        .param("status", "UNKNOWN"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));

        mockMvc.perform(post("/api/admin/coupons")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"折扣大于门槛","thresholdAmount":10,"discountAmount":20,
                                 "scopeType":"ALL"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));

        mockMvc.perform(post("/api/admin/coupons")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"时间倒置","thresholdAmount":10,"discountAmount":5,
                                 "scopeType":"ALL","validFrom":"2099-02-01T00:00:00",
                                 "validTo":"2099-01-01T00:00:00"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));

        mockMvc.perform(get("/api/staff/coupons/options")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(403));

        mockMvc.perform(get("/api/staff/coupons/options")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.status == 'DISABLED')]").isEmpty());
    }

    @Test
    void customerUsesCouponAndCancelReleasesIt() throws Exception {
        String token = login("customer", "customer123");
        long couponId = userCouponId(token, "新客立减20元券");

        long cheapCart = addToCart(token, 16L, 1);
        mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"cartItemIds":[%d],"userCouponId":%d,
                                 "receiverName":"测试收花人","receiverPhone":"13900000003",
                                 "receiverAddress":"上海市测试路1号"}
                                """.formatted(cheapCart, couponId)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(9405));

        long roseCart = addToCart(token, 1L, 1);
        MvcResult created = mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"cartItemIds":[%d,%d],"userCouponId":%d,
                                 "receiverName":"测试收花人","receiverPhone":"13900000003",
                                 "receiverAddress":"上海市测试路1号"}
                                """.formatted(cheapCart, roseCart, couponId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalAmount").value(218.00))
                .andExpect(jsonPath("$.data.discountAmount").value(20.00))
                .andExpect(jsonPath("$.data.payAmount").value(198.00))
                .andExpect(jsonPath("$.data.couponName").value("新客立减20元券"))
                .andExpect(jsonPath("$.data.userCouponId").value(couponId))
                .andReturn();
        long orderId = read(created).path("data").path("id").asLong();

        UserCoupon used = userCouponMapper.selectById(couponId);
        assertThat(used.getStatus()).isEqualTo("USED");
        assertThat(used.getUsedOrderId()).isEqualTo(orderId);
        assertThat(used.getUsedAt()).isNotNull();

        mockMvc.perform(get("/api/customer/coupons/my")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(0));

        mockMvc.perform(post("/api/customer/orders/" + orderId + "/cancel")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reason":"测试取消释放优惠券"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CANCELLED"));

        UserCoupon released = userCouponMapper.selectById(couponId);
        assertThat(released.getStatus()).isEqualTo("UNUSED");
        assertThat(released.getUsedOrderId()).isNull();
        assertThat(released.getUsedAt()).isNull();

        mockMvc.perform(get("/api/customer/coupons/my")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].id").value(couponId));
    }

    @Test
    void productScopeOnlyCountsEligibleItems() throws Exception {
        String token = login("alice", "alice123");
        long couponId = userCouponId(token, "玫瑰系列满199减30");

        long plantCart = addToCart(token, 16L, 1);
        long boxCart = addToCart(token, 8L, 1);

        mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"cartItemIds":[%d,%d],"userCouponId":%d,
                                 "receiverName":"爱丽丝","receiverPhone":"13900000004",
                                 "receiverAddress":"上海市测试路2号"}
                                """.formatted(plantCart, boxCart, couponId)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(9405));

        long roseCart = addToCart(token, 1L, 1);
        mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"cartItemIds":[%d,%d,%d],"userCouponId":%d,
                                 "receiverName":"爱丽丝","receiverPhone":"13900000004",
                                 "receiverAddress":"上海市测试路2号"}
                                """.formatted(plantCart, boxCart, roseCart, couponId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalAmount").value(547.00))
                .andExpect(jsonPath("$.data.discountAmount").value(30.00))
                .andExpect(jsonPath("$.data.payAmount").value(517.00))
                .andExpect(jsonPath("$.data.couponName").value("玫瑰系列满199减30"));
    }

    @Test
    void couponCannotBeUsedTwiceAndIsReusableAfterCancellation() throws Exception {
        String token = login("customer", "customer123");
        long couponId = userCouponId(token, "新客立减20元券");

        long firstCart = addToCart(token, 1L, 1);
        long firstOrder = createOrder(token, List.of(firstCart), couponId);

        long secondCart = addToCart(token, 4L, 1);
        mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"cartItemIds":[%d],"userCouponId":%d,
                                 "receiverName":"测试收花人","receiverPhone":"13900000003",
                                 "receiverAddress":"上海市测试路1号"}
                                """.formatted(secondCart, couponId)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(9404));

        mockMvc.perform(post("/api/customer/orders/" + firstOrder + "/cancel")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk());

        long thirdOrder = createOrder(token, List.of(secondCart), couponId);
        assertThat(thirdOrder).isPositive();
        assertThat(userCouponMapper.selectById(couponId).getUsedOrderId()).isEqualTo(thirdOrder);
    }

    @Test
    void orderCouponQuantityIsCappedAtOneHundredMillion() throws Exception {
        String adminToken = login("admin", "admin123");
        String staffToken = login("staff", "staff123");
        MvcResult created = mockMvc.perform(post("/api/admin/coupons")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"履约上限券","thresholdAmount":0,"discountAmount":6,
                                 "scopeType":"ALL"}
                                """))
                .andExpect(status().isOk())
                .andReturn();
        long couponId = read(created).path("data").path("id").asLong();

        mockMvc.perform(get("/api/staff/coupons/quantity-limit")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.maxQuantity").value(100000000))
                .andExpect(jsonPath("$.data.maxOrderIssueQuantity").value(100000000));

        mockMvc.perform(post("/api/staff/orders/1/coupons")
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"couponId":%d,"quantity":100000001}
                                """.formatted(couponId)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));

        mockMvc.perform(post("/api/staff/orders/1/coupons")
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"couponId":%d,"quantity":8}
                                """.formatted(couponId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(8));
    }

    @Test
    void staffCanIssueCouponForCompletedOrderOnly() throws Exception {
        String adminToken = login("admin", "admin123");
        String staffToken = login("staff", "staff123");
        String customerToken = login("customer", "customer123");

        MvcResult created = mockMvc.perform(post("/api/admin/coupons")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"售后关怀券","thresholdAmount":0,"discountAmount":10,
                                 "scopeType":"ALL"}
                                """))
                .andExpect(status().isOk())
                .andReturn();
        long couponId = read(created).path("data").path("id").asLong();

        mockMvc.perform(get("/api/staff/orders/1/coupons")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].status").value("UNUSED"));

        mockMvc.perform(post("/api/staff/orders/1/coupons")
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                 {"couponId":%d,"quantity":2}
                                 """.formatted(couponId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].name").value("售后关怀券"))
                .andExpect(jsonPath("$.data[0].discountAmount").value(10.00))
                .andExpect(jsonPath("$.data[0].sourceOrderId").value(1));

        mockMvc.perform(post("/api/staff/orders/1/coupons")
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"couponId":%d}
                                """.formatted(couponId)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(9407));

        mockMvc.perform(post("/api/staff/orders/3/coupons")
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"couponId":%d}
                                """.formatted(couponId)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(4002));

        mockMvc.perform(get("/api/staff/orders/1/coupons")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/customer/coupons/my")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.name == '售后关怀券')]").isNotEmpty());
    }

    @Test
    void invalidCouponsAndUnknownTemplatesAreRejected() throws Exception {
        String token = login("customer", "customer123");
        long cartItem = addToCart(token, 1L, 1);

        mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"cartItemIds":[%d],"userCouponId":99999,
                                 "receiverName":"测试收花人","receiverPhone":"13900000003",
                                 "receiverAddress":"上海市测试路1号"}
                                """.formatted(cartItem)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(9403));

        String adminToken = login("admin", "admin123");
        mockMvc.perform(post("/api/staff/orders/1/coupons")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"couponId":99999}
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(9401));
    }

    @Test
    void festivalCouponListKeepsFestivalAndEffectiveValidity() throws Exception {
        String adminToken = login("admin", "admin123");
        MvcResult festivalResult = mockMvc.perform(post("/api/admin/coupons/festivals")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"测试节日","startMonth":1,"startDay":1,
                                 "endMonth":12,"endDay":31}
                                """))
                .andExpect(status().isOk())
                .andReturn();
        long festivalId = read(festivalResult).path("data").path("id").asLong();

        MvcResult couponResult = mockMvc.perform(post("/api/admin/coupons")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"节日花礼券","thresholdAmount":100,"discountAmount":15,
                                 "scopeType":"ALL","validityType":"FESTIVAL","festivalId":%d}
                                """.formatted(festivalId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.festivalName").value("测试节日"))
                .andExpect(jsonPath("$.data.validityType").value("FESTIVAL"))
                .andExpect(jsonPath("$.data.effectiveValidFrom").isNotEmpty())
                .andReturn();
        long couponId = read(couponResult).path("data").path("id").asLong();

        MvcResult listResult = mockMvc.perform(get("/api/admin/coupons")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode listed = null;
        for (JsonNode node : read(listResult).path("data")) {
            if (node.path("id").asLong() == couponId) {
                listed = node;
            }
        }
        assertThat(listed).isNotNull();
        assertThat(listed.path("festivalId").asLong()).isEqualTo(festivalId);
        assertThat(listed.path("festivalName").asText()).isEqualTo("测试节日");
        assertThat(listed.path("effectiveValidFrom").asText()).isNotBlank();
    }

    private long userCouponId(String token, String name) throws Exception {
        MvcResult result = mockMvc.perform(get("/api/customer/coupons/my")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andReturn();
        for (JsonNode node : read(result).path("data")) {
            if (name.equals(node.path("name").asText())) {
                return node.path("id").asLong();
            }
        }
        throw new AssertionError("未找到优惠券: " + name);
    }

    private long createOrder(String token, List<Long> cartItemIds, long couponId) throws Exception {
        String ids = cartItemIds.stream().map(String::valueOf)
                .collect(java.util.stream.Collectors.joining(","));
        MvcResult result = mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"cartItemIds":[%s],"userCouponId":%d,
                                 "receiverName":"测试收花人","receiverPhone":"13900000003",
                                 "receiverAddress":"上海市测试路1号"}
                                """.formatted(ids, couponId)))
                .andExpect(status().isOk())
                .andReturn();
        return read(result).path("data").path("id").asLong();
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

    private long addToCart(String token, long productId, int quantity) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/customer/cart/items")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"productId":%d,"quantity":%d}
                                """.formatted(productId, quantity)))
                .andExpect(status().isOk())
                .andReturn();
        return read(result).path("data").path("id").asLong();
    }

    private JsonNode read(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }
}
