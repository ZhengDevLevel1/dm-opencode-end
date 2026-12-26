package com.flower.mall.module.store;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.mall.module.store.entity.Store;
import com.flower.mall.module.store.mapper.StoreMapper;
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
class StoreDeliveryIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserMapper userMapper;

    @Autowired
    private StoreMapper storeMapper;

    @Test
    void publicStoreListAndAdminCrudWork() throws Exception {
        mockMvc.perform(get("/api/public/stores"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].name").value("花间集·徐汇旗舰店"))
                .andExpect(jsonPath("$.data[0].phone").value("021-64381234"))
                .andExpect(jsonPath("$.data[0].deliveryRadiusKm").isNumber());

        String customerToken = login("customer", "customer123");
        mockMvc.perform(get("/api/admin/stores")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isForbidden());

        String adminToken = login("admin", "admin123");
        long storeId = createStore(adminToken, "测试分店", 1);

        mockMvc.perform(get("/api/admin/stores/" + storeId)
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("测试分店"))
                .andExpect(jsonPath("$.data.enabled").value(1));

        mockMvc.perform(put("/api/admin/stores/" + storeId)
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(storePayload("测试分店·改", 1)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("测试分店·改"));

        mockMvc.perform(delete("/api/admin/stores/" + storeId)
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/admin/stores/" + storeId)
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(9101));
    }

    @Test
    void storePhoneIsRequired() throws Exception {
        String adminToken = login("admin", "admin123");
        mockMvc.perform(post("/api/admin/stores")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"无电话测试店","phone":" ","province":"北京市",
                                 "city":"北京市","district":"朝阳区","detailAddress":"测试路1号",
                                 "longitude":116.4074,"latitude":39.9042,
                                 "deliveryRadiusKm":5,"enabled":1,"sortOrder":20}
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void orderDeliveryTypeFollowsStoreRadiusAndExpressRequiresTrackingNo() throws Exception {
        String customerToken = login("customer", "customer123");
        long localCartItem = addToCart(customerToken, 16L, 1);
        long localOrderId = createOrder(customerToken, localCartItem, 1L,
                121.4468, 31.2043);

        mockMvc.perform(get("/api/customer/orders/" + localOrderId)
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.deliveryType").value("DELIVERY"))
                .andExpect(jsonPath("$.data.storeId").value(1))
                .andExpect(jsonPath("$.data.deliveryDistanceKm").isNumber());

        long expressCartItem = addToCart(customerToken, 16L, 1);
        long expressOrderId = createOrder(customerToken, expressCartItem, 1L,
                116.4074, 39.9042);

        mockMvc.perform(get("/api/customer/orders/" + expressOrderId)
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.deliveryType").value("EXPRESS"))
                .andExpect(jsonPath("$.data.deliveryTypeLabel").value("快递配送"))
                .andExpect(jsonPath("$.data.deliveryAt").doesNotExist())
                .andExpect(jsonPath("$.data.trackingNo").doesNotExist());

        payOrder(customerToken, expressOrderId);
        String staffToken = login("staff", "staff123");
        mockMvc.perform(post("/api/staff/orders/" + expressOrderId + "/accept")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk());
        advance(staffToken, expressOrderId, "PREPARING", null);

        mockMvc.perform(post("/api/staff/orders/" + expressOrderId + "/fulfillment")
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"node":"DELIVERING"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(5503));

        advance(staffToken, expressOrderId, "DELIVERING", "SF1234567890");

        mockMvc.perform(get("/api/customer/orders/" + expressOrderId)
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.trackingNo").value("SF1234567890"));

        advance(staffToken, expressOrderId, "SIGNED", null);
        mockMvc.perform(get("/api/customer/orders/" + expressOrderId)
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("COMPLETED"));
    }

    @Test
    void staffOnlySeesAndHandlesOrdersOfTheirOwnStore() throws Exception {
        String adminToken = login("admin", "admin123");
        long otherStoreId = createStore(adminToken, "北京测试店", 1);

        User staff = userMapper.selectById(2L);
        staff.setStoreId(otherStoreId);
        userMapper.updateById(staff);

        String staffToken = login("staff", "staff123");
        mockMvc.perform(get("/api/staff/orders/1")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(4003));

        mockMvc.perform(get("/api/staff/orders")
                        .header("Authorization", bearer(staffToken))
                        .param("page", "1")
                        .param("size", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(0));

        mockMvc.perform(post("/api/staff/orders/1/accept")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(4003));
        mockMvc.perform(post("/api/staff/orders/5/quick-refund")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(4003));

        String customerToken = login("customer", "customer123");
        long cartItemId = addToCart(customerToken, 16L, 1);
        long orderId = createOrder(customerToken, cartItemId, otherStoreId,
                116.4074, 39.9042);
        payOrder(customerToken, orderId);

        mockMvc.perform(get("/api/staff/orders/" + orderId)
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.storeId").value(otherStoreId));
        mockMvc.perform(post("/api/staff/orders/" + orderId + "/accept")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk());
    }

    @Test
    void orderRejectsMissingOrDisabledStore() throws Exception {
        String customerToken = login("customer", "customer123");
        long cartItemId = addToCart(customerToken, 16L, 1);
        mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderPayload(cartItemId, 999999L, 121.4468, 31.2043)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(9101));

        String adminToken = login("admin", "admin123");
        long disabledStoreId = createStore(adminToken, "停用测试店", 0);
        long secondCartItem = addToCart(customerToken, 16L, 1);
        mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderPayload(secondCartItem, disabledStoreId, 121.4468, 31.2043)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(9102));
    }

    @Test
    void orderRejectedWhenNoEnabledStoreExists() throws Exception {
        for (Store store : storeMapper.selectList(null)) {
            store.setEnabled(0);
            storeMapper.updateById(store);
        }
        String customerToken = login("customer", "customer123");
        long cartItemId = addToCart(customerToken, 16L, 1);
        mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"cartItemIds":[%d],
                                 "receiverName":"测试收花人","receiverPhone":"13900000003",
                                 "receiverAddress":"测试收货地址","receiverLongitude":121.4468,
                                 "receiverLatitude":31.2043}
                                """.formatted(cartItemId)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(9103));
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

    private long createOrder(String token, long cartItemId, long storeId,
                             double longitude, double latitude) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderPayload(cartItemId, storeId, longitude, latitude)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PENDING_PAYMENT"))
                .andReturn();
        return read(result).path("data").path("id").asLong();
    }

    private String orderPayload(long cartItemId, long storeId,
                                double longitude, double latitude) {
        return """
                {"cartItemIds":[%d],"storeId":%d,
                 "receiverName":"测试收花人","receiverPhone":"13900000003",
                 "receiverAddress":"测试收货地址","receiverLongitude":%s,"receiverLatitude":%s}
                """.formatted(cartItemId, storeId, longitude, latitude);
    }

    private void payOrder(String customerToken, long orderId) throws Exception {
        MvcResult paymentResult = mockMvc.perform(post("/api/customer/payments/orders/" + orderId)
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andReturn();
        String paymentNo = read(paymentResult).path("data").path("paymentNo").asText();
        mockMvc.perform(post("/api/customer/payments/" + paymentNo + "/mock-callback")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("SUCCESS"));
    }

    private void advance(String staffToken, long orderId, String node, String trackingNo)
            throws Exception {
        String trackingPart = trackingNo == null
                ? ""
                : ",\"trackingNo\":\"" + trackingNo + "\"";
        mockMvc.perform(post("/api/staff/orders/" + orderId + "/fulfillment")
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"node":"%s","remark":"测试推进"%s}
                                """.formatted(node, trackingPart)))
                .andExpect(status().isOk());
    }

    private long createStore(String adminToken, String name, int enabled) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/admin/stores")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(storePayload(name, enabled)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").isNumber())
                .andReturn();
        return read(result).path("data").path("id").asLong();
    }

    private String storePayload(String name, int enabled) {
        return """
                {"name":"%s","phone":"021-12345678","province":"北京市","city":"北京市",
                 "district":"朝阳区","detailAddress":"测试路1号","longitude":116.4074,
                 "latitude":39.9042,"deliveryRadiusKm":5,"enabled":%d,"sortOrder":20}
                """.formatted(name, enabled);
    }

    private JsonNode read(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }
}
