package com.flower.mall.module.export;

import com.flower.mall.common.export.CsvExportService;
import com.flower.mall.common.util.PiiMasker;
import com.flower.mall.module.ai.dto.AiCallLogVO;
import com.flower.mall.module.coupon.dto.CouponDistributionVO;
import com.flower.mall.module.coupon.service.CouponDistributionService;
import com.flower.mall.module.ai.service.AiCallLogService;
import com.flower.mall.module.log.entity.OperationLog;
import com.flower.mall.module.log.service.OperationLogService;
import com.flower.mall.module.order.dto.OrderItemVO;
import com.flower.mall.module.order.dto.OrderVO;
import com.flower.mall.module.order.service.OrderService;
import com.flower.mall.module.product.dto.ProductQuery;
import com.flower.mall.module.product.dto.ProductVO;
import com.flower.mall.module.product.service.ProductService;
import com.flower.mall.module.recommendation.dto.RecommendationLogVO;
import com.flower.mall.module.recommendation.service.RecommendationService;
import com.flower.mall.module.review.dto.ReviewVO;
import com.flower.mall.module.review.service.ReviewService;
import com.flower.mall.module.user.dto.UserVO;
import com.flower.mall.module.user.service.UserService;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class DataExportService {

    private final CsvExportService csvExportService;
    private final OperationLogService operationLogService;
    private final AiCallLogService aiCallLogService;
    private final RecommendationService recommendationService;
    private final UserService userService;
    private final ProductService productService;
    private final ReviewService reviewService;
    private final OrderService orderService;
    private final CouponDistributionService couponDistributionService;

    public void exportOperationLogs(HttpServletResponse response, String module, String username,
                                    LocalDateTime start, LocalDateTime end) {
        csvExportService.export(response, "operation-logs", List.of(
                        "ID", "用户ID", "用户名", "模块", "操作", "方法", "请求路径", "请求方式",
                        "请求参数", "是否成功", "错误信息", "IP", "耗时(ms)", "创建时间"),
                (page, size) -> com.flower.mall.common.api.PageResult.of(
                        operationLogService.page(page, size, module, username, start, end)),
                this::operationLogRow);
    }

    public void exportAiCalls(HttpServletResponse response, String scene, String status,
                              LocalDateTime start, LocalDateTime end) {
        csvExportService.export(response, "ai-call-logs", List.of(
                        "ID", "请求ID", "用户ID", "用户角色", "场景", "模型", "状态", "是否降级",
                        "降级阶段", "降级原因", "耗时(ms)", "首字耗时(ms)", "提示词Token",
                        "补全Token", "总Token", "预估费用", "请求字符数", "响应字符数",
                        "会话标识", "错误码", "创建时间"),
                (page, size) -> aiCallLogService.page(page, size, scene, status, start, end),
                this::aiCallRow);
    }

    public void exportRecommendationLogs(HttpServletResponse response, Long userId, String keyword,
                                         String scene, LocalDateTime start, LocalDateTime end) {
        csvExportService.export(response, "recommendation-logs", List.of(
                        "ID", "用户ID", "用户昵称", "场景", "场景名称", "节日", "季节", "季节名称",
                        "是否冷启动", "商品ID", "权重快照", "详情", "创建时间"),
                (page, size) -> recommendationService.pageLogs(page, size, userId, keyword, scene, start, end),
                this::recommendationLogRow);
    }

    public void exportUsers(HttpServletResponse response, String keyword, String role, String status) {
        csvExportService.export(response, "users", List.of(
                        "ID", "用户名", "昵称", "手机号", "邮箱", "角色", "角色名称",
                        "状态", "状态名称", "绑定门店", "注册时间"),
                (page, size) -> userService.page(page, size, keyword, role, status),
                this::userRow);
    }

    public void exportProducts(HttpServletResponse response, ProductQuery query) {
        csvExportService.export(response, "products", List.of(
                        "ID", "商品名称", "分类", "花语", "适用场合", "节日标签", "售价",
                        "原价", "库存", "销量", "评分", "评价数", "价格带", "季节",
                        "季节名称", "状态", "状态名称", "主图", "图片数量", "花材",
                        "规格", "创建时间", "更新时间"),
                (page, size) -> {
                    ProductQuery copy = copyQuery(query);
                    copy.setPage(page);
                    copy.setSize(size);
                    return productService.pageVO(copy, true);
                },
                this::productRow);
    }

    public void exportReviews(HttpServletResponse response, Long productId, String status, String keyword) {
        csvExportService.export(response, "reviews", List.of(
                        "ID", "订单ID", "订单明细ID", "商品ID", "商品名称", "用户ID", "用户昵称",
                        "评分", "评价内容", "图片", "商家回复", "状态", "状态名称", "创建时间"),
                (page, size) -> reviewService.pageAdmin(page, size, productId, status, keyword),
                this::reviewRow);
    }

    public void exportOrders(HttpServletResponse response, String status, String keyword,
                             LocalDateTime start, LocalDateTime end) {
        csvExportService.export(response, "orders", List.of(
                        "ID", "订单号", "用户ID", "买家用户名", "买家昵称", "买家手机号",
                        "商品总额", "优惠金额", "实付金额", "优惠券", "订单状态", "状态名称",
                        "收货人", "收货电话", "收货地址", "门店", "门店地址", "配送方式",
                        "配送距离(km)", "快递单号", "备注", "贺卡", "预约送达时间",
                        "支付截止时间", "支付时间", "完成时间", "创建时间", "商品明细"),
                (page, size) -> orderService.pageForStaff(page, size, status, keyword, start, end),
                this::orderRow);
    }

    public void exportCouponDistributions(HttpServletResponse response) {
        csvExportService.export(response, "coupon-distributions", List.of(
                        "ID", "优惠券ID", "优惠券名称", "优惠券类型", "门槛金额", "优惠金额",
                        "有效期开始", "有效期结束", "发放标题", "发放对象", "领取期限(分钟)",
                        "发放数量", "覆盖人数", "已领取", "已使用", "备注", "创建人", "创建时间"),
                couponDistributionService::page,
                this::couponDistributionRow);
    }

    private Object[] couponDistributionRow(CouponDistributionVO distribution) {
        return new Object[]{
                distribution.getId(), distribution.getCouponId(), distribution.getCouponName(),
                distribution.getCouponScopeTypeLabel(), distribution.getThresholdAmount(),
                distribution.getDiscountAmount(), distribution.getValidFrom(), distribution.getValidTo(),
                distribution.getTitle(), distribution.getAudienceTypeLabel(),
                distribution.getClaimExpireMinutes(), distribution.getQuantity(),
                distribution.getRecipientCount(), distribution.getClaimedCount(),
                distribution.getUsedCount(), PiiMasker.maskText(distribution.getRemark()),
                distribution.getCreatedByName(), distribution.getCreatedAt()
        };
    }

    private Object[] operationLogRow(OperationLog log) {
        return new Object[]{
                log.getId(), log.getUserId(), log.getUsername(), log.getModule(), log.getOperation(),
                log.getMethod(), log.getRequestUri(), log.getRequestMethod(),
                PiiMasker.maskStructured(log.getRequestParams()),
                log.getSuccess(), PiiMasker.maskText(log.getErrorMessage()), log.getIp(),
                log.getDurationMs(), log.getCreatedAt()
        };
    }

    private Object[] aiCallRow(AiCallLogVO log) {
        return new Object[]{
                log.getId(), log.getRequestId(), log.getUserId(), log.getUserRole(), log.getScene(),
                log.getModel(), log.getStatus(), log.isDegraded() ? "是" : "否",
                log.getDegradedStage(), PiiMasker.maskText(log.getFallbackReason()), log.getLatencyMs(),
                log.getFirstTokenMs(), log.getPromptTokens(), log.getCompletionTokens(),
                log.getTotalTokens(), log.getEstimatedCost(), log.getRequestChars(),
                log.getResponseChars(), PiiMasker.maskToken(log.getSessionId()),
                log.getErrorCode(), log.getCreatedAt()
        };
    }

    private Object[] recommendationLogRow(RecommendationLogVO log) {
        return new Object[]{
                log.getId(), log.getUserId(), log.getUserNickname(), log.getScene(), log.getSceneLabel(),
                log.getFestival(), log.getSeason(), log.getSeasonLabel(), log.isColdStart() ? "是" : "否",
                log.getProductIds(), log.getWeightsJson(),
                PiiMasker.maskStructured(log.getDetailJson()), log.getCreatedAt()
        };
    }

    private Object[] userRow(UserVO user) {
        return new Object[]{
                user.getId(), user.getUsername(), user.getNickname(),
                PiiMasker.maskPhone(user.getPhone()), PiiMasker.maskEmail(user.getEmail()),
                user.getRole(), user.getRoleLabel(), user.getStatus(), user.getStatusLabel(),
                user.getStoreName(), user.getCreatedAt()
        };
    }

    private Object[] productRow(ProductVO product) {
        String materials = product.getFlowerMaterials() == null ? "" : product.getFlowerMaterials().stream()
                .filter(Objects::nonNull)
                .map(item -> item.getName())
                .filter(Objects::nonNull)
                .collect(Collectors.joining("、"));
        String specs = product.getSpecs() == null ? "" : product.getSpecs().stream()
                .filter(Objects::nonNull)
                .map(item -> item.getName() + " ¥" + item.getPrice())
                .collect(Collectors.joining("、"));
        int imageCount = product.getImageUrls() == null ? 0 : product.getImageUrls().size();
        return new Object[]{
                product.getId(), product.getName(), product.getCategory(), product.getFlowerMeaning(),
                product.getOccasionTags(), product.getFestivalTags(), product.getPrice(),
                product.getOriginalPrice(), product.getStock(), product.getSalesCount(),
                product.getRatingAvg(), product.getRatingCount(), product.getPriceBand(),
                product.getSeasonSuitability(), product.getSeasonLabel(), product.getStatus(),
                product.getStatusLabel(), product.getImageUrl(), imageCount, materials, specs,
                product.getCreatedAt(), product.getUpdatedAt()
        };
    }

    private Object[] reviewRow(ReviewVO review) {
        return new Object[]{
                review.getId(), review.getOrderId(), review.getOrderItemId(), review.getProductId(),
                review.getProductName(), review.getUserId(), review.getNickname(), review.getRating(),
                PiiMasker.maskText(review.getContent()), join(review.getImages()),
                PiiMasker.maskText(review.getReply()), review.getStatus(),
                review.getStatusLabel(), review.getCreatedAt()
        };
    }

    private Object[] orderRow(OrderVO order) {
        String items = order.getItems() == null ? "" : order.getItems().stream()
                .filter(Objects::nonNull)
                .map(this::orderItemSummary)
                .collect(Collectors.joining("；"));
        return new Object[]{
                order.getId(), order.getOrderNo(), order.getUserId(), order.getBuyerUsername(),
                order.getBuyerNickname(), PiiMasker.maskPhone(order.getBuyerPhone()),
                order.getTotalAmount(), order.getDiscountAmount(), order.getPayAmount(),
                order.getCouponName(), order.getStatus(), order.getStatusLabel(),
                PiiMasker.maskName(order.getReceiverName()),
                PiiMasker.maskPhone(order.getReceiverPhone()),
                PiiMasker.maskAddress(order.getReceiverAddress()), order.getStoreName(),
                order.getStoreAddress(), order.getDeliveryTypeLabel(), order.getDeliveryDistanceKm(),
                order.getTrackingNo(), PiiMasker.maskFreeText(order.getRemark()),
                PiiMasker.maskFreeText(order.getGreetingCard()),
                order.getDeliveryAt(), order.getPaymentExpireAt(), order.getPaidAt(),
                order.getCompletedAt(), order.getCreatedAt(), items
        };
    }

    private String orderItemSummary(OrderItemVO item) {
        String spec = item.getSpecName() == null ? "" : "（" + item.getSpecName() + "）";
        return item.getProductName() + spec + " ×" + item.getQuantity();
    }

    private ProductQuery copyQuery(ProductQuery source) {
        ProductQuery query = new ProductQuery();
        if (source == null) {
            return query;
        }
        query.setKeyword(source.getKeyword());
        query.setCategory(source.getCategory());
        query.setOccasion(source.getOccasion());
        query.setFestival(source.getFestival());
        query.setSeason(source.getSeason());
        query.setStatus(source.getStatus());
        query.setLowStock(source.getLowStock());
        query.setStockLevel(source.getStockLevel());
        query.setMinPrice(source.getMinPrice());
        query.setMaxPrice(source.getMaxPrice());
        query.setSort(source.getSort());
        return query;
    }

    private String join(Collection<String> values) {
        if (values == null) {
            return "";
        }
        return values.stream().filter(Objects::nonNull).collect(Collectors.joining(" | "));
    }
}
