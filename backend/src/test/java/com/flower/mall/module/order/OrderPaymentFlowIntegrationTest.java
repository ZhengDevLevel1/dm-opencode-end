package com.flower.mall.module.order;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.mall.module.cart.entity.CartItem;
import com.flower.mall.module.cart.mapper.CartItemMapper;
import com.flower.mall.module.order.entity.Order;
import com.flower.mall.module.order.mapper.OrderMapper;
import com.flower.mall.module.product.entity.Product;
import com.flower.mall.module.product.mapper.ProductMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;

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
class OrderPaymentFlowIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private ProductMapper productMapper;

    @Autowired
    private CartItemMapper cartItemMapper;

    @Autowired
    private OrderMapper orderMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void loginWorksAndRoleProtectionIsEnforced() throws Exception {
        String customerToken = login("customer", "customer123");
        String adminToken = login("admin", "admin123");

        mockMvc.perform(get("/api/admin/stats/overview")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(403));

        mockMvc.perform(get("/api/customer/orders"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(401));

        mockMvc.perform(get("/api/admin/stats/overview")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalOrders").isNumber())
                .andExpect(jsonPath("$.data.onSaleProducts").isNumber());

        mockMvc.perform(post("/api/common/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"disabled","password":"customer123"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(1004));

        mockMvc.perform(post("/api/customer/orders/1/cancel")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(4002));
    }

    @Test
    void createOrderDeductsStockAndCancelRestoresIt() throws Exception {
        String token = login("customer", "customer123");
        long cartItemId = addToCart(token, 16L, 2);
        int stockAfterAdd = productMapper.selectById(16L).getStock();
        assertThat(stockAfterAdd).isEqualTo(6);

        long orderId = createOrder(token, cartItemId);
        assertThat(productMapper.selectById(16L).getStock()).isEqualTo(4);

        mockMvc.perform(get("/api/customer/orders/" + orderId)
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PENDING_PAYMENT"))
                .andExpect(jsonPath("$.data.items[0].productId").value(16))
                .andExpect(jsonPath("$.data.items[0].flowerSummary").value("康乃馨"))
                .andExpect(jsonPath("$.data.items[0].giftAccessories")
                        .value("手写贺卡 ×1 · 保鲜剂 ×2 · 养护卡 ×1"));

        mockMvc.perform(post("/api/customer/orders/" + orderId + "/cancel")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reason":"测试取消"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CANCELLED"));

        assertThat(productMapper.selectById(16L).getStock()).isEqualTo(6);

        mockMvc.perform(post("/api/customer/orders/" + orderId + "/cancel")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(4002));
    }

    @Test
    void pendingPaymentExposesDeadlineAndRejectsExpiredPayment() throws Exception {
        String token = login("customer", "customer123");
        long cartItemId = addToCart(token, 5L, 1);
        long orderId = createOrder(token, cartItemId);

        Order created = orderMapper.selectById(orderId);
        assertThat(created.getPaymentExpireAt()).isNotNull();
        assertThat(created.getPaymentExpireAt()).isAfter(LocalDateTime.now().plusMinutes(29));

        mockMvc.perform(get("/api/customer/orders/" + orderId)
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.paymentExpireAt").isNotEmpty());

        MvcResult paymentResult = mockMvc.perform(post("/api/customer/payments/orders/" + orderId)
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andReturn();
        String paymentNo = read(paymentResult).path("data").path("paymentNo").asText();

        Order patch = new Order();
        patch.setId(orderId);
        patch.setPaymentExpireAt(LocalDateTime.now().minusSeconds(1));
        orderMapper.updateById(patch);

        mockMvc.perform(post("/api/customer/payments/" + paymentNo + "/mock-callback")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(4005));

        mockMvc.perform(post("/api/customer/payments/orders/" + orderId)
                        .header("Authorization", bearer(token)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(4005));
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void expiredPendingOrderIsCancelledOnReadAndRestoresStock() throws Exception {
        String token = login("customer", "customer123");
        int stockBefore = productMapper.selectById(5L).getStock();
        long orderId = 0;
        try {
            long cartItemId = addToCart(token, 5L, 1);
            orderId = createOrder(token, cartItemId);
            assertThat(productMapper.selectById(5L).getStock()).isEqualTo(stockBefore - 1);

            jdbcTemplate.update(
                    "UPDATE shop_order SET payment_expire_at = ? WHERE id = ?",
                    LocalDateTime.now().minusSeconds(1),
                    orderId);

            mockMvc.perform(get("/api/customer/orders/" + orderId)
                            .header("Authorization", bearer(token)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.status").value("CANCELLED"))
                    .andExpect(jsonPath("$.data.cancelReason").value("支付超时，系统自动取消"));

            assertThat(productMapper.selectById(5L).getStock()).isEqualTo(stockBefore);
        } finally {
            Order created = orderId > 0 ? orderMapper.selectById(orderId) : null;
            if (created != null) {
                if ("PENDING_PAYMENT".equals(created.getStatus())) {
                    productMapper.update(null, Wrappers.<Product>lambdaUpdate()
                            .eq(Product::getId, 5L)
                            .setSql("stock = stock + 1"));
                }
                jdbcTemplate.update("DELETE FROM payment_record WHERE order_id = ?", orderId);
                jdbcTemplate.update("DELETE FROM order_item WHERE order_id = ?", orderId);
                jdbcTemplate.update("DELETE FROM inventory_record WHERE order_no = ?", created.getOrderNo());
                jdbcTemplate.update("DELETE FROM shop_order WHERE id = ?", orderId);
            }
        }
    }

    @Test
    void createOrderSnapshotsSpecFlowerAndGiftAccessories() throws Exception {
        String token = login("customer", "customer123");
        MvcResult cartResult = mockMvc.perform(post("/api/customer/cart/items")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"productId":1,"quantity":1,"specId":1,"wrapId":1}
                                """))
                .andExpect(status().isOk())
                .andReturn();
        long cartItemId = read(cartResult).path("data").path("id").asLong();

        mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"cartItemIds":[%d],"receiverName":"测试收花人",
                                 "receiverPhone":"13900000003","receiverAddress":"上海市测试路1号"}
                                """.formatted(cartItemId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items[0].specName").value("心动款 · 11枝"))
                .andExpect(jsonPath("$.data.items[0].wrapName").value("雾面米白"))
                .andExpect(jsonPath("$.data.items[0].flowerSummary").value("红玫瑰 ×11、尤加利 ×3"))
                .andExpect(jsonPath("$.data.items[0].giftAccessories")
                        .value("手写贺卡 ×1 · 保鲜剂 ×2 · 养护卡 ×1"));
    }

    @Test
    void buyNowOrderUsesProductSelectionWithoutAddingOrConsumingCart() throws Exception {
        String token = login("customer", "customer123");

        MvcResult first = mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"buyNow":{"productId":1,"quantity":2,"specId":2,"wrapId":1},
                                 "userCouponId":1,
                                 "receiverName":"测试收花人","receiverPhone":"13900000003",
                                 "receiverAddress":"上海市测试路1号"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PENDING_PAYMENT"))
                .andExpect(jsonPath("$.data.items.length()").value(1))
                .andExpect(jsonPath("$.data.items[0].productId").value(1))
                .andExpect(jsonPath("$.data.items[0].quantity").value(2))
                .andExpect(jsonPath("$.data.items[0].unitPrice").value(329.00))
                .andExpect(jsonPath("$.data.items[0].subtotal").value(658.00))
                .andExpect(jsonPath("$.data.items[0].specName").value("深爱款 · 19枝"))
                .andExpect(jsonPath("$.data.items[0].wrapName").value("雾面米白"))
                .andExpect(jsonPath("$.data.items[0].flowerSummary")
                        .value("红玫瑰 ×19、尤加利 ×5、满天星 ×2"))
                .andExpect(jsonPath("$.data.totalAmount").value(658.00))
                .andExpect(jsonPath("$.data.discountAmount").value(20.00))
                .andExpect(jsonPath("$.data.payAmount").value(638.00))
                .andReturn();
        long orderId = read(first).path("data").path("id").asLong();

        assertThat(productMapper.selectById(1L).getStock()).isEqualTo(118);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM cart_item WHERE user_id = 3", Integer.class)).isZero();
        assertThat(jdbcTemplate.queryForObject(
                "SELECT used_order_id FROM user_coupon WHERE id = 1", Long.class)).isEqualTo(orderId);

        long cartItemId = addToCart(token, 16L, 1);
        mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"buyNow":{"productId":1,"quantity":3},
                                 "receiverName":"测试收花人","receiverPhone":"13900000003",
                                 "receiverAddress":"上海市测试路1号"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items.length()").value(1))
                .andExpect(jsonPath("$.data.items[0].productId").value(1))
                .andExpect(jsonPath("$.data.items[0].quantity").value(3))
                .andExpect(jsonPath("$.data.items[0].specId").value(0))
                .andExpect(jsonPath("$.data.items[0].wrapId").value(0))
                .andExpect(jsonPath("$.data.items[0].unitPrice").value(199.00))
                .andExpect(jsonPath("$.data.items[0].subtotal").value(597.00))
                .andExpect(jsonPath("$.data.totalAmount").value(597.00))
                .andExpect(jsonPath("$.data.payAmount").value(597.00));

        assertThat(productMapper.selectById(1L).getStock()).isEqualTo(115);
        assertThat(productMapper.selectById(16L).getStock()).isEqualTo(6);
        mockMvc.perform(get("/api/customer/cart")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].id").value(cartItemId))
                .andExpect(jsonPath("$.data[0].quantity").value(1));
    }

    @Test
    void buyNowRejectsInvalidAndConflictingRequests() throws Exception {
        String token = login("customer", "customer123");
        long cartItemId = addToCart(token, 5L, 1);

        mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"cartItemIds":[%d],"buyNow":{"productId":1,"quantity":1},
                                 "receiverName":"测试收花人","receiverPhone":"13900000003",
                                 "receiverAddress":"上海市测试路1号"}
                                """.formatted(cartItemId)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));

        mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"buyNow":{"quantity":1},
                                 "receiverName":"测试收花人","receiverPhone":"13900000003",
                                 "receiverAddress":"上海市测试路1号"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));

        mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"buyNow":{"productId":1,"quantity":0},
                                 "receiverName":"测试收花人","receiverPhone":"13900000003",
                                 "receiverAddress":"上海市测试路1号"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));

        mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"buyNow":{"productId":1,"quantity":100},
                                 "receiverName":"测试收花人","receiverPhone":"13900000003",
                                 "receiverAddress":"上海市测试路1号"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));

        mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"buyNow":{"productId":1},
                                 "receiverName":"测试收花人","receiverPhone":"13900000003",
                                 "receiverAddress":"上海市测试路1号"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));

        mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"buyNow":{"productId":1,"quantity":1,"specId":4},
                                 "receiverName":"测试收花人","receiverPhone":"13900000003",
                                 "receiverAddress":"上海市测试路1号"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));

        mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"buyNow":{"productId":1,"quantity":1,"wrapId":999999},
                                 "receiverName":"测试收花人","receiverPhone":"13900000003",
                                 "receiverAddress":"上海市测试路1号"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));

        mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"buyNow":{"productId":999999,"quantity":1},
                                 "receiverName":"测试收花人","receiverPhone":"13900000003",
                                 "receiverAddress":"上海市测试路1号"}
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(2001));

        mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"buyNow":{"productId":15,"quantity":1},
                                 "receiverName":"测试收花人","receiverPhone":"13900000003",
                                 "receiverAddress":"上海市测试路1号"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(2002));

        mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"buyNow":{"productId":16,"quantity":7},
                                 "receiverName":"测试收花人","receiverPhone":"13900000003",
                                 "receiverAddress":"上海市测试路1号"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(2003));

        assertThat(productMapper.selectById(16L).getStock()).isEqualTo(6);
        mockMvc.perform(get("/api/customer/cart")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].id").value(cartItemId));
    }

    @Test
    void paymentIsIdempotentAndFulfillmentAndReviewFlowIsGuarded() throws Exception {
        String customerToken = login("customer", "customer123");
        String staffToken = login("staff", "staff123");
        long cartItemId = addToCart(customerToken, 5L, 1);
        long orderId = createOrder(customerToken, cartItemId);
        int salesBeforePay = productMapper.selectById(5L).getSalesCount();

        MvcResult paymentResult = mockMvc.perform(post("/api/customer/payments/orders/" + orderId)
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andReturn();
        String paymentNo = read(paymentResult).path("data").path("paymentNo").asText();

        mockMvc.perform(post("/api/customer/payments/" + paymentNo + "/mock-callback")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("SUCCESS"));
        mockMvc.perform(post("/api/customer/payments/" + paymentNo + "/mock-callback")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("SUCCESS"));

        mockMvc.perform(get("/api/customer/orders/" + orderId)
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PAID"));
        assertThat(productMapper.selectById(5L).getSalesCount()).isEqualTo(salesBeforePay + 1);

        mockMvc.perform(post("/api/customer/payments/orders/" + orderId)
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(5003));

        mockMvc.perform(post("/api/staff/orders/" + orderId + "/accept")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].node").value("ACCEPTED"));

        mockMvc.perform(post("/api/staff/orders/" + orderId + "/fulfillment")
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"node":"DELIVERING","remark":"跳级测试"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(5502));

        advanceFulfillment(staffToken, orderId, "PREPARING");
        advanceFulfillment(staffToken, orderId, "DELIVERING");
        advanceFulfillment(staffToken, orderId, "SIGNED");

        MvcResult detailResult = mockMvc.perform(get("/api/customer/orders/" + orderId)
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("COMPLETED"))
                .andReturn();
        long orderItemId = read(detailResult).path("data").path("items").get(0).path("id").asLong();

        mockMvc.perform(post("/api/customer/reviews")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"orderItemId":%d,"rating":5,"content":"流程测试评价"}
                                """.formatted(orderItemId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.rating").value(5));

        mockMvc.perform(post("/api/customer/reviews")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"orderItemId":%d,"rating":4,"content":"重复评价"}
                                """.formatted(orderItemId)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(6001));
    }

    @Test
    void afterSaleApprovalRefundsAndRestoresStock() throws Exception {
        String customerToken = login("customer", "customer123");
        String staffToken = login("staff", "staff123");
        int stockBefore = productMapper.selectById(5L).getStock();
        int salesBefore = productMapper.selectById(5L).getSalesCount();
        long cartItemId = addToCart(customerToken, 5L, 1);
        long orderId = createOrder(customerToken, cartItemId);
        payOrder(customerToken, orderId);
        completeFulfillment(staffToken, orderId);

        mockMvc.perform(post("/api/customer/orders/" + orderId + "/after-sale")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reason":"花材不新鲜，申请退款"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("AFTER_SALE"));

        mockMvc.perform(post("/api/staff/orders/" + orderId + "/after-sale")
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"approved":true,"remark":"同意退款"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REFUNDED"));

        assertThat(productMapper.selectById(5L).getStock()).isEqualTo(stockBefore);
        assertThat(productMapper.selectById(5L).getSalesCount()).isEqualTo(salesBefore);
        mockMvc.perform(get("/api/customer/payments/orders/" + orderId)
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REFUNDED"));
    }

    @Test
    void afterSaleRejectionReturnsOrderToCompleted() throws Exception {
        String customerToken = login("customer", "customer123");
        String aliceToken = login("alice", "alice123");
        String staffToken = login("staff", "staff123");

        mockMvc.perform(post("/api/customer/orders/3/after-sale")
                        .header("Authorization", bearer(aliceToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reason":"未完成订单不应允许售后"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(4002));

        mockMvc.perform(post("/api/customer/orders/1/after-sale")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reason":"包装破损"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("AFTER_SALE"));

        mockMvc.perform(post("/api/staff/orders/1/after-sale")
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"approved":false,"remark":"不符合售后条件"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("COMPLETED"))
                .andExpect(jsonPath("$.data.afterSaleReason").value(org.hamcrest.Matchers.containsString("拒绝退款")));

        mockMvc.perform(get("/api/customer/payments/orders/1")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("SUCCESS"));
    }

    @Test
    void staffCancelPaidOrderRefundsAndRestoresStock() throws Exception {
        String customerToken = login("customer", "customer123");
        String staffToken = login("staff", "staff123");
        int stockBefore = productMapper.selectById(5L).getStock();
        int salesBefore = productMapper.selectById(5L).getSalesCount();
        long cartItemId = addToCart(customerToken, 5L, 1);
        long orderId = createOrder(customerToken, cartItemId);
        payOrder(customerToken, orderId);

        mockMvc.perform(post("/api/staff/orders/" + orderId + "/cancel")
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reason":"店员取消已支付订单"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CANCELLED"));

        assertThat(productMapper.selectById(5L).getStock()).isEqualTo(stockBefore);
        assertThat(productMapper.selectById(5L).getSalesCount()).isEqualTo(salesBefore);
        mockMvc.perform(get("/api/customer/payments/orders/" + orderId)
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REFUNDED"));
    }

    @Test
    void quickRefundReleasesCouponAndIsBlockedAfterAcceptance() throws Exception {
        String customerToken = login("customer", "customer123");
        String staffToken = login("staff", "staff123");
        int stockBefore = productMapper.selectById(5L).getStock();
        int salesBefore = productMapper.selectById(5L).getSalesCount();

        long cartItemId = addToCart(customerToken, 5L, 1);
        long orderId = createOrder(customerToken, cartItemId, 1L);
        payOrder(customerToken, orderId);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT status FROM user_coupon WHERE id = 1", String.class)).isEqualTo("USED");

        mockMvc.perform(post("/api/staff/orders/" + orderId + "/quick-refund")
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reason":"客户临时取消"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REFUNDED"))
                .andExpect(jsonPath("$.data.afterSaleReason").value("快速退款：客户临时取消"));

        assertThat(productMapper.selectById(5L).getStock()).isEqualTo(stockBefore);
        assertThat(productMapper.selectById(5L).getSalesCount()).isEqualTo(salesBefore);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT status FROM user_coupon WHERE id = 1", String.class)).isEqualTo("UNUSED");
        assertThat(jdbcTemplate.queryForObject(
                "SELECT used_order_id FROM user_coupon WHERE id = 1", Long.class)).isNull();
        mockMvc.perform(get("/api/customer/payments/orders/" + orderId)
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REFUNDED"));

        mockMvc.perform(post("/api/staff/orders/" + orderId + "/quick-refund")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(4002));

        long acceptedOrderId = createOrder(customerToken, addToCart(customerToken, 5L, 1));
        payOrder(customerToken, acceptedOrderId);
        mockMvc.perform(post("/api/staff/orders/" + acceptedOrderId + "/accept")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/staff/orders/" + acceptedOrderId + "/quick-refund")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(4002));
        assertThat(orderMapper.selectById(acceptedOrderId).getStatus()).isEqualTo("FULFILLING");
        assertThat(productMapper.selectById(5L).getStock()).isEqualTo(stockBefore - 1);
        assertThat(productMapper.selectById(5L).getSalesCount()).isEqualTo(salesBefore + 1);
    }

    @Test
    void customerQuickRefundReleasesCouponAndIsBlockedAfterAcceptance() throws Exception {
        String customerToken = login("customer", "customer123");
        String aliceToken = login("alice", "alice123");
        String staffToken = login("staff", "staff123");
        int stockBefore = productMapper.selectById(5L).getStock();
        int salesBefore = productMapper.selectById(5L).getSalesCount();

        long pendingOrderId = createOrder(customerToken, addToCart(customerToken, 5L, 1));
        mockMvc.perform(post("/api/customer/orders/" + pendingOrderId + "/quick-refund")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(4002));
        mockMvc.perform(post("/api/customer/orders/" + pendingOrderId + "/cancel")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk());

        long orderId = createOrder(customerToken, addToCart(customerToken, 5L, 1), 1L);
        payOrder(customerToken, orderId);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT status FROM user_coupon WHERE id = 1", String.class)).isEqualTo("USED");

        mockMvc.perform(post("/api/customer/orders/" + orderId + "/quick-refund")
                        .header("Authorization", bearer(aliceToken)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(4001));
        assertThat(orderMapper.selectById(orderId).getStatus()).isEqualTo("PAID");

        mockMvc.perform(post("/api/customer/orders/" + orderId + "/quick-refund")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REFUNDED"))
                .andExpect(jsonPath("$.data.afterSaleReason").value("快速退款"));

        assertThat(productMapper.selectById(5L).getStock()).isEqualTo(stockBefore);
        assertThat(productMapper.selectById(5L).getSalesCount()).isEqualTo(salesBefore);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT status FROM user_coupon WHERE id = 1", String.class)).isEqualTo("UNUSED");
        assertThat(jdbcTemplate.queryForObject(
                "SELECT used_order_id FROM user_coupon WHERE id = 1", Long.class)).isNull();
        mockMvc.perform(get("/api/customer/payments/orders/" + orderId)
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REFUNDED"));
        mockMvc.perform(get("/api/customer/orders/" + orderId)
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REFUNDED"))
                .andExpect(jsonPath("$.data.afterSaleReason").value("快速退款"));

        mockMvc.perform(post("/api/customer/orders/" + orderId + "/quick-refund")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(4002));

        long acceptedOrderId = createOrder(customerToken, addToCart(customerToken, 5L, 1));
        payOrder(customerToken, acceptedOrderId);
        mockMvc.perform(post("/api/staff/orders/" + acceptedOrderId + "/accept")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/customer/orders/" + acceptedOrderId + "/quick-refund")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(4002));
        assertThat(orderMapper.selectById(acceptedOrderId).getStatus()).isEqualTo("FULFILLING");
        assertThat(productMapper.selectById(5L).getStock()).isEqualTo(stockBefore - 1);
        assertThat(productMapper.selectById(5L).getSalesCount()).isEqualTo(salesBefore + 1);
    }

    @Test
    void paymentAndReviewRejectInvalidOrderStates() throws Exception {
        String customerToken = login("customer", "customer123");
        String aliceToken = login("alice", "alice123");

        mockMvc.perform(post("/api/customer/payments/orders/4")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(4002));

        mockMvc.perform(post("/api/customer/payments/orders/2")
                        .header("Authorization", bearer(aliceToken)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(4002));

        mockMvc.perform(post("/api/customer/reviews")
                        .header("Authorization", bearer(aliceToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"orderItemId":5,"rating":5,"content":"未完成订单评价"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(6002));
    }

    @Test
    void staleCartCannotOversellStock() throws Exception {
        String customerToken = login("customer", "customer123");
        long cartItemId = addToCart(customerToken, 16L, 6);
        createOrder(customerToken, cartItemId);
        assertThat(productMapper.selectById(16L).getStock()).isZero();
        assertThat(productMapper.deductStock(16L, 1)).isZero();

        CartItem stale = new CartItem();
        stale.setUserId(4L);
        stale.setProductId(16L);
        stale.setQuantity(1);
        cartItemMapper.insert(stale);

        String aliceToken = login("alice", "alice123");
        assertThat(productMapper.selectById(16L).getStatus()).isEqualTo("OFF_SHELF");
        mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(aliceToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"receiverName":"爱丽丝","receiverPhone":"13900000004",
                                 "receiverAddress":"上海市静安区测试路1号"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(2002));
        assertThat(productMapper.selectById(16L).getStock()).isZero();
    }

    @Test
    void offShelfProductCannotBeAddedToCart() throws Exception {
        String token = login("customer", "customer123");
        mockMvc.perform(post("/api/customer/cart/items")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"productId":15,"quantity":1}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(2002));
    }

    @Test
    void duplicateReviewOnSeededOrderIsRejected() throws Exception {
        String token = login("customer", "customer123");
        mockMvc.perform(post("/api/customer/reviews")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"orderItemId":2,"rating":4,"content":"百合很新鲜"}
                                """))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/customer/reviews")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"orderItemId":2,"rating":4,"content":"再次评价"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(6001));
    }

    @Test
    void onlyAcceptedStaffOrAdminCanAdvanceFulfillment() throws Exception {
        String customerToken = login("customer", "customer123");
        String staffToken = login("staff", "staff123");
        String secondStaffToken = login("staff2", "staff123");
        String adminToken = login("admin", "admin123");

        long cartItemId = addToCart(customerToken, 5L, 1);
        long orderId = createOrder(customerToken, cartItemId);
        payOrder(customerToken, orderId);

        mockMvc.perform(post("/api/staff/orders/" + orderId + "/accept")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/staff/orders/" + orderId + "/fulfillment")
                        .header("Authorization", bearer(secondStaffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"node":"PREPARING","remark":"其他店员尝试推进"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(4003));

        advanceFulfillment(adminToken, orderId, "PREPARING");
        advanceFulfillment(staffToken, orderId, "DELIVERING");
        advanceFulfillment(staffToken, orderId, "SIGNED");
    }

    @Test
    void adminCanUpdatePaymentTimeoutAndNewOrdersUseIt() throws Exception {
        String adminToken = login("admin", "admin123");
        String customerToken = login("customer", "customer123");

        mockMvc.perform(get("/api/admin/order-settings")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(403));

        mockMvc.perform(get("/api/admin/order-settings")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.paymentTimeoutMinutes").isNumber());

        mockMvc.perform(put("/api/admin/order-settings")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"paymentTimeoutMinutes":45}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.paymentTimeoutMinutes").value(45));

        mockMvc.perform(put("/api/admin/order-settings")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"paymentTimeoutMinutes":0}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));

        long cartItemId = addToCart(customerToken, 5L, 1);
        long orderId = createOrder(customerToken, cartItemId);
        Order created = orderMapper.selectById(orderId);
        assertThat(created.getPaymentExpireAt()).isAfter(LocalDateTime.now().plusMinutes(44));
    }

    private String login(String username, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/common/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s","password":"%s"}
                                """.formatted(username, password)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.token").isNotEmpty())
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

    private long createOrder(String token, long cartItemId) throws Exception {
        return createOrder(token, cartItemId, null);
    }

    private long createOrder(String token, long cartItemId, Long userCouponId) throws Exception {
        String couponField = userCouponId == null ? "" : ",\"userCouponId\":" + userCouponId;
        MvcResult result = mockMvc.perform(post("/api/customer/orders")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"cartItemIds":[%d],"receiverName":"测试收花人",
                                 "receiverPhone":"13900000003","receiverAddress":"上海市测试路1号"%s}
                                """.formatted(cartItemId, couponField)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PENDING_PAYMENT"))
                .andReturn();
        return read(result).path("data").path("id").asLong();
    }

    private void payOrder(String customerToken, long orderId) throws Exception {
        MvcResult paymentResult = mockMvc.perform(post("/api/customer/payments/orders/" + orderId)
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andReturn();
        String paymentNo = read(paymentResult).path("data").path("paymentNo").asText();
        mockMvc.perform(post("/api/customer/payments/" + paymentNo + "/mock-callback")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("SUCCESS"));
    }

    private void completeFulfillment(String staffToken, long orderId) throws Exception {
        mockMvc.perform(post("/api/staff/orders/" + orderId + "/accept")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk());
        advanceFulfillment(staffToken, orderId, "PREPARING");
        advanceFulfillment(staffToken, orderId, "DELIVERING");
        advanceFulfillment(staffToken, orderId, "SIGNED");
    }

    private void advanceFulfillment(String staffToken, long orderId, String node) throws Exception {
        mockMvc.perform(post("/api/staff/orders/" + orderId + "/fulfillment")
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"node":"%s","remark":"测试推进"}
                                """.formatted(node)))
                .andExpect(status().isOk());
    }

    private JsonNode read(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }
}
