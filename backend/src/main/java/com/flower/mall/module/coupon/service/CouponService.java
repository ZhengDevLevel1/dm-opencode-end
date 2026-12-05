package com.flower.mall.module.coupon.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.flower.mall.common.enums.CouponScopeType;
import com.flower.mall.common.enums.CouponStatus;
import com.flower.mall.common.enums.UserCouponStatus;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.module.coupon.dto.CouponSaveRequest;
import com.flower.mall.module.coupon.dto.CouponStatsVO;
import com.flower.mall.module.coupon.dto.CouponVO;
import com.flower.mall.module.coupon.dto.CustomerCouponVO;
import com.flower.mall.module.coupon.entity.Coupon;
import com.flower.mall.module.coupon.entity.CouponProduct;
import com.flower.mall.module.coupon.entity.UserCoupon;
import com.flower.mall.module.coupon.entity.UserCouponProduct;
import com.flower.mall.module.coupon.mapper.CouponMapper;
import com.flower.mall.module.coupon.mapper.CouponProductMapper;
import com.flower.mall.module.coupon.mapper.UserCouponMapper;
import com.flower.mall.module.coupon.mapper.UserCouponProductMapper;
import com.flower.mall.module.product.entity.Product;
import com.flower.mall.module.product.mapper.ProductMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CouponService {

    private final CouponMapper couponMapper;
    private final CouponProductMapper couponProductMapper;
    private final UserCouponMapper userCouponMapper;
    private final UserCouponProductMapper userCouponProductMapper;
    private final ProductMapper productMapper;

    public List<CouponVO> listAll() {
        List<Coupon> coupons = couponMapper.selectList(Wrappers.<Coupon>lambdaQuery()
                .orderByDesc(Coupon::getStatus)
                .orderByDesc(Coupon::getId));
        Map<Long, List<Long>> productIdsByCoupon = loadCouponProductIds(
                coupons.stream().map(Coupon::getId).toList());
        Map<Long, Product> products = loadProducts(productIdsByCoupon.values().stream()
                .flatMap(Collection::stream).toList());
        return coupons.stream()
                .map(coupon -> toCouponVO(coupon, productIdsByCoupon.getOrDefault(coupon.getId(), List.of()),
                        products))
                .toList();
    }

    @Transactional
    public CouponVO create(CouponSaveRequest request) {
        Coupon coupon = new Coupon();
        applyRequest(coupon, request);
        couponMapper.insert(coupon);
        replaceCouponProducts(coupon, request.getProductIds());
        return toCouponVO(couponMapper.selectById(coupon.getId()),
                loadCouponProductIds(List.of(coupon.getId())).getOrDefault(coupon.getId(), List.of()),
                loadProducts(request.getProductIds()));
    }

    @Transactional
    public CouponVO update(Long id, CouponSaveRequest request) {
        Coupon coupon = getRequired(id);
        applyRequest(coupon, request);
        couponMapper.updateById(coupon);
        replaceCouponProducts(coupon, request.getProductIds());
        List<Long> productIds = loadCouponProductIds(List.of(id)).getOrDefault(id, List.of());
        return toCouponVO(couponMapper.selectById(id), productIds, loadProducts(productIds));
    }

    @Transactional
    public CouponVO updateStatus(Long id, String status) {
        CouponStatus target = parseStatus(status);
        Coupon coupon = getRequired(id);
        coupon.setStatus(target.name());
        couponMapper.updateById(coupon);
        List<Long> productIds = loadCouponProductIds(List.of(id)).getOrDefault(id, List.of());
        return toCouponVO(couponMapper.selectById(id), productIds, loadProducts(productIds));
    }

    public List<CustomerCouponVO> listAvailableForUser(Long userId) {
        LocalDateTime now = LocalDateTime.now();
        List<UserCoupon> coupons = userCouponMapper.selectList(Wrappers.<UserCoupon>lambdaQuery()
                .eq(UserCoupon::getUserId, userId)
                .eq(UserCoupon::getStatus, UserCouponStatus.UNUSED.name())
                .and(wrapper -> wrapper.isNull(UserCoupon::getValidFrom)
                        .or().le(UserCoupon::getValidFrom, now))
                .and(wrapper -> wrapper.isNull(UserCoupon::getValidTo)
                        .or().ge(UserCoupon::getValidTo, now))
                .orderByAsc(UserCoupon::getValidTo)
                .orderByDesc(UserCoupon::getId));
        return toCustomerCouponVOs(coupons);
    }

    public List<CustomerCouponVO> listIssuedForOrder(Long orderId) {
        List<UserCoupon> coupons = userCouponMapper.selectList(Wrappers.<UserCoupon>lambdaQuery()
                .eq(UserCoupon::getSourceOrderId, orderId)
                .orderByDesc(UserCoupon::getId));
        return toCustomerCouponVOs(coupons);
    }

    public List<CustomerCouponVO> listAllForUser(Long userId) {
        List<UserCoupon> coupons = userCouponMapper.selectList(Wrappers.<UserCoupon>lambdaQuery()
                .eq(UserCoupon::getUserId, userId)
                .orderByDesc(UserCoupon::getCreatedAt)
                .orderByDesc(UserCoupon::getId));
        return toCustomerCouponVOs(coupons).stream()
                .sorted(Comparator
                        .comparingInt((CustomerCouponVO coupon) -> statusPriority(coupon.getStatus()))
                        .thenComparing(coupon -> coupon.getValidTo() == null
                                ? LocalDateTime.MAX : coupon.getValidTo()))
                .toList();
    }

    public List<CustomerCouponVO> listClaimableForUser(Long userId) {
        LocalDateTime now = LocalDateTime.now();
        List<UserCoupon> coupons = userCouponMapper.selectList(Wrappers.<UserCoupon>lambdaQuery()
                .eq(UserCoupon::getUserId, userId)
                .eq(UserCoupon::getStatus, UserCouponStatus.UNCLAIMED.name())
                .and(wrapper -> wrapper.isNull(UserCoupon::getClaimExpireAt)
                        .or().gt(UserCoupon::getClaimExpireAt, now))
                .orderByAsc(UserCoupon::getClaimExpireAt)
                .orderByAsc(UserCoupon::getId));
        if (coupons.isEmpty()) {
            return List.of();
        }
        Map<Long, Coupon> templates = couponMapper.selectBatchIds(coupons.stream()
                        .map(UserCoupon::getCouponId)
                        .distinct()
                        .toList())
                .stream()
                .collect(Collectors.toMap(Coupon::getId, Function.identity()));
        List<UserCoupon> claimable = coupons.stream()
                .filter(coupon -> isTemplateClaimable(templates.get(coupon.getCouponId()), now))
                .toList();
        return toCustomerCouponVOs(claimable);
    }

    @Transactional
    public CustomerCouponVO claim(Long userId, Long userCouponId) {
        UserCoupon userCoupon = userCouponMapper.selectOne(Wrappers.<UserCoupon>lambdaQuery()
                .eq(UserCoupon::getId, userCouponId)
                .eq(UserCoupon::getUserId, userId));
        if (userCoupon == null) {
            throw BusinessException.of(ErrorCode.USER_COUPON_NOT_FOUND);
        }
        LocalDateTime now = LocalDateTime.now();
        UserCouponStatus current = UserCouponStatus.valueOf(userCoupon.getStatus());
        if (current == UserCouponStatus.UNUSED || current == UserCouponStatus.USED) {
            throw BusinessException.of(ErrorCode.COUPON_ALREADY_CLAIMED);
        }
        if (current == UserCouponStatus.EXPIRED) {
            throw BusinessException.of(ErrorCode.COUPON_CLAIM_EXPIRED);
        }
        if (userCoupon.getClaimExpireAt() != null && !userCoupon.getClaimExpireAt().isAfter(now)) {
            markExpired(userCoupon.getId());
            throw BusinessException.of(ErrorCode.COUPON_CLAIM_EXPIRED);
        }
        Coupon template = couponMapper.selectById(userCoupon.getCouponId());
        if (!isTemplateClaimable(template, now)) {
            throw BusinessException.of(ErrorCode.COUPON_NOT_CLAIMABLE);
        }
        int updated = userCouponMapper.update(null, Wrappers.<UserCoupon>lambdaUpdate()
                .eq(UserCoupon::getId, userCouponId)
                .eq(UserCoupon::getUserId, userId)
                .eq(UserCoupon::getStatus, UserCouponStatus.UNCLAIMED.name())
                .set(UserCoupon::getStatus, UserCouponStatus.UNUSED.name())
                .set(UserCoupon::getClaimedAt, now)
                .set(UserCoupon::getUpdatedAt, now));
        if (updated == 0) {
            throw BusinessException.of(ErrorCode.COUPON_ALREADY_CLAIMED);
        }
        return toCustomerCouponVOs(List.of(userCouponMapper.selectById(userCouponId))).get(0);
    }

    @Transactional
    public List<CustomerCouponVO> claimAll(Long userId) {
        LocalDateTime now = LocalDateTime.now();
        List<UserCoupon> coupons = userCouponMapper.selectList(Wrappers.<UserCoupon>lambdaQuery()
                .eq(UserCoupon::getUserId, userId)
                .eq(UserCoupon::getStatus, UserCouponStatus.UNCLAIMED.name())
                .and(wrapper -> wrapper.isNull(UserCoupon::getClaimExpireAt)
                        .or().gt(UserCoupon::getClaimExpireAt, now))
                .orderByAsc(UserCoupon::getClaimExpireAt)
                .orderByAsc(UserCoupon::getId));
        List<CustomerCouponVO> claimed = new ArrayList<>();
        for (UserCoupon coupon : coupons) {
            try {
                claimed.add(claim(userId, coupon.getId()));
            } catch (BusinessException exception) {
                if (exception.getCode() != ErrorCode.COUPON_CLAIM_EXPIRED.getCode()
                        && exception.getCode() != ErrorCode.COUPON_NOT_CLAIMABLE.getCode()) {
                    throw exception;
                }
            }
        }
        return claimed;
    }

    public CouponStatsVO stats() {
        LocalDateTime now = LocalDateTime.now();
        List<Coupon> coupons = couponMapper.selectList(Wrappers.<Coupon>lambdaQuery()
                .orderByDesc(Coupon::getId));
        Map<Long, List<UserCoupon>> byCoupon = userCouponMapper.selectList(null).stream()
                .collect(Collectors.groupingBy(UserCoupon::getCouponId));
        List<CouponStatsVO.Item> items = new ArrayList<>();
        long totalIssued = 0;
        long totalClaimed = 0;
        long totalUsed = 0;
        long totalExpired = 0;
        for (Coupon coupon : coupons) {
            List<UserCoupon> userCoupons = byCoupon.getOrDefault(coupon.getId(), List.of());
            long issued = userCoupons.size();
            long claimed = userCoupons.stream()
                    .filter(userCoupon -> {
                        UserCouponStatus status = effectiveStatus(userCoupon, now);
                        return status == UserCouponStatus.UNUSED || status == UserCouponStatus.USED;
                    })
                    .count();
            long used = userCoupons.stream()
                    .filter(userCoupon -> effectiveStatus(userCoupon, now) == UserCouponStatus.USED)
                    .count();
            long expired = userCoupons.stream()
                    .filter(userCoupon -> effectiveStatus(userCoupon, now) == UserCouponStatus.EXPIRED)
                    .count();
            CouponStatus status = CouponStatus.valueOf(coupon.getStatus());
            items.add(CouponStatsVO.Item.builder()
                    .couponId(coupon.getId())
                    .name(coupon.getName())
                    .status(status.name())
                    .statusLabel(status.getLabel())
                    .issuedCount(issued)
                    .claimedCount(claimed)
                    .usedCount(used)
                    .expiredCount(expired)
                    .claimRate(percent(claimed, issued))
                    .useRate(percent(used, issued))
                    .build());
            totalIssued += issued;
            totalClaimed += claimed;
            totalUsed += used;
            totalExpired += expired;
        }
        return CouponStatsVO.builder()
                .issuedCount(totalIssued)
                .claimedCount(totalClaimed)
                .usedCount(totalUsed)
                .expiredCount(totalExpired)
                .claimRate(percent(totalClaimed, totalIssued))
                .useRate(percent(totalUsed, totalIssued))
                .items(items)
                .build();
    }

    public Coupon getRequiredCoupon(Long id) {
        return getRequired(id);
    }

    @Transactional
    public CustomerCouponVO issue(Long orderId, Long userId, Long issuedBy, Long couponId,
                                  Integer claimExpireMinutes) {
        Coupon coupon = getRequired(couponId);
        if (!CouponStatus.ENABLED.name().equals(coupon.getStatus())) {
            throw BusinessException.of(ErrorCode.COUPON_DISABLED);
        }
        LocalDateTime now = LocalDateTime.now();
        if (coupon.getValidTo() != null && !coupon.getValidTo().isAfter(now)) {
            throw BusinessException.of(ErrorCode.COUPON_DISABLED, "优惠券已过期，无法发放");
        }
        UserCoupon existing = userCouponMapper.selectOne(Wrappers.<UserCoupon>lambdaQuery()
                .eq(UserCoupon::getUserId, userId)
                .eq(UserCoupon::getSourceOrderId, orderId)
                .eq(UserCoupon::getCouponId, couponId)
                .last("LIMIT 1"));
        if (existing != null) {
            throw BusinessException.of(ErrorCode.COUPON_ALREADY_ISSUED);
        }
        LocalDateTime claimExpireAt = claimExpireMinutes == null || claimExpireMinutes <= 0
                ? null
                : now.plusMinutes(Math.min(claimExpireMinutes, 43200));
        UserCoupon userCoupon = createIssuedCoupon(coupon, userId, orderId, issuedBy,
                null, claimExpireAt, "ORDER");
        return toCustomerCouponVOs(List.of(userCouponMapper.selectById(userCoupon.getId()))).get(0);
    }

    @Transactional
    public UserCoupon createIssuedCoupon(Coupon coupon, Long userId, Long sourceOrderId, Long issuedBy,
                                         Long distributionId, LocalDateTime claimExpireAt,
                                         String sourceType) {
        List<Long> productIds = loadCouponProductIds(List.of(coupon.getId()))
                .getOrDefault(coupon.getId(), List.of());
        if (CouponScopeType.PRODUCT.name().equals(coupon.getScopeType()) && productIds.isEmpty()) {
            throw BusinessException.of(ErrorCode.COUPON_SCOPE_EMPTY, "优惠券未配置可用商品，无法发放");
        }
        UserCoupon userCoupon = new UserCoupon();
        userCoupon.setCouponId(coupon.getId());
        userCoupon.setUserId(userId);
        userCoupon.setName(coupon.getName());
        userCoupon.setThresholdAmount(coupon.getThresholdAmount());
        userCoupon.setDiscountAmount(coupon.getDiscountAmount());
        userCoupon.setScopeType(coupon.getScopeType());
        userCoupon.setValidFrom(coupon.getValidFrom());
        userCoupon.setValidTo(coupon.getValidTo());
        userCoupon.setClaimExpireAt(claimExpireAt);
        userCoupon.setSourceType(sourceType);
        userCoupon.setDistributionId(distributionId);
        userCoupon.setStatus(claimExpireAt == null
                ? UserCouponStatus.UNUSED.name() : UserCouponStatus.UNCLAIMED.name());
        userCoupon.setSourceOrderId(sourceOrderId);
        userCoupon.setIssuedBy(issuedBy);
        userCouponMapper.insert(userCoupon);
        for (Long productId : productIds) {
            UserCouponProduct link = new UserCouponProduct();
            link.setUserCouponId(userCoupon.getId());
            link.setProductId(productId);
            userCouponProductMapper.insert(link);
        }
        return userCoupon;
    }

    public CouponApplication resolveForOrder(Long userId, Long userCouponId, BigDecimal total,
                                             Map<Long, BigDecimal> productSubtotals) {
        if (userCouponId == null) {
            return null;
        }
        UserCoupon userCoupon = userCouponMapper.selectOne(Wrappers.<UserCoupon>lambdaQuery()
                .eq(UserCoupon::getId, userCouponId)
                .eq(UserCoupon::getUserId, userId));
        if (userCoupon == null) {
            throw BusinessException.of(ErrorCode.USER_COUPON_NOT_FOUND);
        }
        if (!UserCouponStatus.UNUSED.name().equals(userCoupon.getStatus())) {
            throw BusinessException.of(ErrorCode.USER_COUPON_UNAVAILABLE, "优惠券已使用");
        }
        LocalDateTime now = LocalDateTime.now();
        if (userCoupon.getValidFrom() != null && userCoupon.getValidFrom().isAfter(now)) {
            throw BusinessException.of(ErrorCode.USER_COUPON_UNAVAILABLE, "优惠券尚未生效");
        }
        if (userCoupon.getValidTo() != null && userCoupon.getValidTo().isBefore(now)) {
            throw BusinessException.of(ErrorCode.USER_COUPON_UNAVAILABLE, "优惠券已过期");
        }
        BigDecimal eligibleSubtotal = eligibleSubtotal(userCoupon, total, productSubtotals);
        BigDecimal threshold = userCoupon.getThresholdAmount() == null
                ? BigDecimal.ZERO : userCoupon.getThresholdAmount();
        if (eligibleSubtotal.compareTo(threshold) < 0) {
            throw BusinessException.of(ErrorCode.COUPON_THRESHOLD_NOT_MET,
                    "优惠券需满 " + threshold.setScale(2, RoundingMode.HALF_UP)
                            + " 元，当前可用商品金额为 "
                            + eligibleSubtotal.setScale(2, RoundingMode.HALF_UP) + " 元");
        }
        BigDecimal discount = userCoupon.getDiscountAmount() == null
                ? BigDecimal.ZERO : userCoupon.getDiscountAmount();
        discount = discount.min(eligibleSubtotal).setScale(2, RoundingMode.HALF_UP);
        if (discount.compareTo(BigDecimal.ZERO) <= 0) {
            throw BusinessException.of(ErrorCode.USER_COUPON_UNAVAILABLE, "优惠券优惠金额异常");
        }
        return new CouponApplication(userCoupon, discount);
    }

    @Transactional
    public void markUsed(Long userCouponId, Long userId, Long orderId) {
        LocalDateTime now = LocalDateTime.now();
        int updated = userCouponMapper.update(null, Wrappers.<UserCoupon>lambdaUpdate()
                .eq(UserCoupon::getId, userCouponId)
                .eq(UserCoupon::getUserId, userId)
                .eq(UserCoupon::getStatus, UserCouponStatus.UNUSED.name())
                .set(UserCoupon::getStatus, UserCouponStatus.USED.name())
                .set(UserCoupon::getUsedOrderId, orderId)
                .set(UserCoupon::getUsedAt, now)
                .set(UserCoupon::getUpdatedAt, now));
        if (updated == 0) {
            throw BusinessException.of(ErrorCode.USER_COUPON_UNAVAILABLE, "优惠券状态已变化，请重新选择");
        }
    }

    @Transactional
    public void releaseForOrder(Long orderId) {
        userCouponMapper.update(null, Wrappers.<UserCoupon>lambdaUpdate()
                .eq(UserCoupon::getUsedOrderId, orderId)
                .eq(UserCoupon::getStatus, UserCouponStatus.USED.name())
                .set(UserCoupon::getStatus, UserCouponStatus.UNUSED.name())
                .set(UserCoupon::getUsedOrderId, null)
                .set(UserCoupon::getUsedAt, null)
                .set(UserCoupon::getUpdatedAt, LocalDateTime.now()));
    }

    private BigDecimal eligibleSubtotal(UserCoupon userCoupon, BigDecimal total,
                                        Map<Long, BigDecimal> productSubtotals) {
        if (CouponScopeType.ALL.name().equals(userCoupon.getScopeType())) {
            return total;
        }
        List<Long> productIds = loadUserCouponProductIds(List.of(userCoupon.getId()))
                .getOrDefault(userCoupon.getId(), List.of());
        if (productIds.isEmpty()) {
            throw BusinessException.of(ErrorCode.COUPON_SCOPE_EMPTY);
        }
        return productIds.stream()
                .map(productSubtotals::get)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
    }

    private List<CustomerCouponVO> toCustomerCouponVOs(List<UserCoupon> coupons) {
        if (coupons.isEmpty()) {
            return List.of();
        }
        Map<Long, List<Long>> productIds = loadUserCouponProductIds(
                coupons.stream().map(UserCoupon::getId).toList());
        Map<Long, Product> products = loadProducts(productIds.values().stream()
                .flatMap(Collection::stream).toList());
        LocalDateTime now = LocalDateTime.now();
        return coupons.stream()
                .map(coupon -> {
                    CouponScopeType scope = CouponScopeType.valueOf(coupon.getScopeType());
                    UserCouponStatus status = effectiveStatus(coupon, now);
                    List<Long> ids = productIds.getOrDefault(coupon.getId(), List.of());
                    return CustomerCouponVO.builder()
                            .id(coupon.getId())
                            .couponId(coupon.getCouponId())
                            .name(coupon.getName())
                            .thresholdAmount(coupon.getThresholdAmount())
                            .discountAmount(coupon.getDiscountAmount())
                            .scopeType(scope.name())
                            .scopeTypeLabel(scope.getLabel())
                            .status(status.name())
                            .statusLabel(status.getLabel())
                            .validFrom(coupon.getValidFrom())
                            .validTo(coupon.getValidTo())
                            .claimExpireAt(coupon.getClaimExpireAt())
                            .claimedAt(coupon.getClaimedAt())
                            .sourceType(coupon.getSourceType())
                            .distributionId(coupon.getDistributionId())
                            .claimable(status == UserCouponStatus.UNCLAIMED)
                            .productIds(ids)
                            .productNames(ids.stream()
                                    .map(products::get)
                                    .filter(Objects::nonNull)
                                    .map(Product::getName)
                                    .toList())
                            .sourceOrderId(coupon.getSourceOrderId())
                            .issuedAt(coupon.getCreatedAt())
                            .build();
                })
                .toList();
    }

    private CouponVO toCouponVO(Coupon coupon, List<Long> productIds, Map<Long, Product> products) {
        CouponScopeType scope = CouponScopeType.valueOf(coupon.getScopeType());
        CouponStatus status = CouponStatus.valueOf(coupon.getStatus());
        return CouponVO.builder()
                .id(coupon.getId())
                .name(coupon.getName())
                .thresholdAmount(coupon.getThresholdAmount())
                .discountAmount(coupon.getDiscountAmount())
                .scopeType(scope.name())
                .scopeTypeLabel(scope.getLabel())
                .status(status.name())
                .statusLabel(status.getLabel())
                .validFrom(coupon.getValidFrom())
                .validTo(coupon.getValidTo())
                .productIds(productIds)
                .productNames(productIds.stream()
                        .map(products::get)
                        .filter(Objects::nonNull)
                        .map(Product::getName)
                        .toList())
                .createdAt(coupon.getCreatedAt())
                .updatedAt(coupon.getUpdatedAt())
                .build();
    }

    private void applyRequest(Coupon coupon, CouponSaveRequest request) {
        CouponScopeType scope = parseScope(request.getScopeType());
        CouponStatus status = request.getStatus() == null
                ? CouponStatus.ENABLED : parseStatus(request.getStatus());
        BigDecimal threshold = request.getThresholdAmount() == null
                ? BigDecimal.ZERO : request.getThresholdAmount().setScale(2, RoundingMode.HALF_UP);
        BigDecimal discount = request.getDiscountAmount() == null
                ? BigDecimal.ZERO : request.getDiscountAmount().setScale(2, RoundingMode.HALF_UP);
        if (discount.compareTo(BigDecimal.ZERO) <= 0) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "优惠金额必须大于 0");
        }
        if (threshold.compareTo(BigDecimal.ZERO) < 0) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "使用门槛不能小于 0");
        }
        if (threshold.compareTo(BigDecimal.ZERO) > 0 && discount.compareTo(threshold) > 0) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "优惠金额不能高于使用门槛");
        }
        if (request.getValidFrom() != null && request.getValidTo() != null
                && !request.getValidTo().isAfter(request.getValidFrom())) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "结束时间必须晚于开始时间");
        }
        coupon.setName(request.getName().trim());
        coupon.setThresholdAmount(threshold);
        coupon.setDiscountAmount(discount);
        coupon.setScopeType(scope.name());
        coupon.setStatus(status.name());
        coupon.setValidFrom(request.getValidFrom());
        coupon.setValidTo(request.getValidTo());
    }

    private void replaceCouponProducts(Coupon coupon, List<Long> productIds) {
        couponProductMapper.delete(Wrappers.<CouponProduct>lambdaQuery()
                .eq(CouponProduct::getCouponId, coupon.getId()));
        if (!CouponScopeType.PRODUCT.name().equals(coupon.getScopeType())) {
            return;
        }
        List<Long> ids = productIds == null ? List.of() : productIds.stream()
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        if (ids.isEmpty()) {
            throw BusinessException.of(ErrorCode.COUPON_SCOPE_EMPTY);
        }
        Map<Long, Product> products = loadProducts(ids);
        if (products.size() != ids.size()) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "部分优惠商品不存在");
        }
        for (Long productId : ids) {
            CouponProduct link = new CouponProduct();
            link.setCouponId(coupon.getId());
            link.setProductId(productId);
            couponProductMapper.insert(link);
        }
    }

    private Map<Long, List<Long>> loadCouponProductIds(Collection<Long> couponIds) {
        List<Long> ids = couponIds.stream().filter(Objects::nonNull).distinct().toList();
        if (ids.isEmpty()) {
            return Map.of();
        }
        return couponProductMapper.selectList(Wrappers.<CouponProduct>lambdaQuery()
                        .in(CouponProduct::getCouponId, ids)
                        .orderByAsc(CouponProduct::getId))
                .stream()
                .collect(Collectors.groupingBy(CouponProduct::getCouponId, LinkedHashMap::new,
                        Collectors.mapping(CouponProduct::getProductId, Collectors.toList())));
    }

    private Map<Long, List<Long>> loadUserCouponProductIds(Collection<Long> userCouponIds) {
        List<Long> ids = userCouponIds.stream().filter(Objects::nonNull).distinct().toList();
        if (ids.isEmpty()) {
            return Map.of();
        }
        return userCouponProductMapper.selectList(Wrappers.<UserCouponProduct>lambdaQuery()
                        .in(UserCouponProduct::getUserCouponId, ids)
                        .orderByAsc(UserCouponProduct::getId))
                .stream()
                .collect(Collectors.groupingBy(UserCouponProduct::getUserCouponId, LinkedHashMap::new,
                        Collectors.mapping(UserCouponProduct::getProductId, Collectors.toList())));
    }

    private Map<Long, Product> loadProducts(Collection<Long> productIds) {
        List<Long> ids = productIds == null ? List.of() : productIds.stream()
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        if (ids.isEmpty()) {
            return Map.of();
        }
        return productMapper.selectBatchIds(ids).stream()
                .collect(Collectors.toMap(Product::getId, Function.identity()));
    }

    private Coupon getRequired(Long id) {
        Coupon coupon = couponMapper.selectById(id);
        if (coupon == null) {
            throw BusinessException.of(ErrorCode.COUPON_NOT_FOUND);
        }
        return coupon;
    }

    private CouponScopeType parseScope(String scopeType) {
        try {
            return StringUtils.hasText(scopeType)
                    ? CouponScopeType.valueOf(scopeType) : CouponScopeType.ALL;
        } catch (IllegalArgumentException ex) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "优惠范围不合法");
        }
    }

    private CouponStatus parseStatus(String status) {
        try {
            return CouponStatus.valueOf(status);
        } catch (IllegalArgumentException | NullPointerException ex) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "优惠券状态不合法");
        }
    }

    private boolean isTemplateClaimable(Coupon coupon, LocalDateTime now) {
        return coupon != null
                && CouponStatus.ENABLED.name().equals(coupon.getStatus())
                && (coupon.getValidTo() == null || coupon.getValidTo().isAfter(now));
    }

    private void markExpired(Long userCouponId) {
        userCouponMapper.update(null, Wrappers.<UserCoupon>lambdaUpdate()
                .eq(UserCoupon::getId, userCouponId)
                .eq(UserCoupon::getStatus, UserCouponStatus.UNCLAIMED.name())
                .set(UserCoupon::getStatus, UserCouponStatus.EXPIRED.name())
                .set(UserCoupon::getUpdatedAt, LocalDateTime.now()));
    }

    private UserCouponStatus effectiveStatus(UserCoupon coupon, LocalDateTime now) {
        UserCouponStatus status;
        try {
            status = UserCouponStatus.valueOf(coupon.getStatus());
        } catch (IllegalArgumentException exception) {
            return UserCouponStatus.EXPIRED;
        }
        if (status == UserCouponStatus.USED) {
            return UserCouponStatus.USED;
        }
        if (status == UserCouponStatus.EXPIRED) {
            return UserCouponStatus.EXPIRED;
        }
        if (status == UserCouponStatus.UNCLAIMED) {
            if (coupon.getClaimExpireAt() != null && !coupon.getClaimExpireAt().isAfter(now)) {
                return UserCouponStatus.EXPIRED;
            }
            return UserCouponStatus.UNCLAIMED;
        }
        if (coupon.getValidTo() != null && coupon.getValidTo().isBefore(now)) {
            return UserCouponStatus.EXPIRED;
        }
        return UserCouponStatus.UNUSED;
    }

    private int statusPriority(String status) {
        return switch (status) {
            case "UNCLAIMED" -> 0;
            case "UNUSED" -> 1;
            case "USED" -> 2;
            default -> 3;
        };
    }

    private BigDecimal percent(long part, long total) {
        if (total <= 0) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        return BigDecimal.valueOf(part)
                .multiply(BigDecimal.valueOf(100))
                .divide(BigDecimal.valueOf(total), 2, RoundingMode.HALF_UP);
    }

    public record CouponApplication(UserCoupon userCoupon, BigDecimal discountAmount) {
    }
}
