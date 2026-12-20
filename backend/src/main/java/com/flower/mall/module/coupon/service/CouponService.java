package com.flower.mall.module.coupon.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.flower.mall.common.enums.CouponScopeType;
import com.flower.mall.common.enums.CouponStatus;
import com.flower.mall.common.enums.CouponValidityType;
import com.flower.mall.common.enums.UserCouponStatus;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.CouponClaimExpiredException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.module.coupon.dto.CouponQuantityStat;
import com.flower.mall.module.coupon.dto.CouponSaveRequest;
import com.flower.mall.module.coupon.dto.CouponStatsVO;
import com.flower.mall.module.coupon.dto.CouponVO;
import com.flower.mall.module.coupon.dto.CustomerCouponVO;
import com.flower.mall.module.coupon.entity.Coupon;
import com.flower.mall.module.coupon.entity.CouponDistribution;
import com.flower.mall.module.coupon.entity.CouponFestival;
import com.flower.mall.module.coupon.entity.CouponProduct;
import com.flower.mall.module.coupon.entity.UserCoupon;
import com.flower.mall.module.coupon.entity.UserCouponProduct;
import com.flower.mall.module.coupon.mapper.CouponDistributionMapper;
import com.flower.mall.module.coupon.mapper.CouponMapper;
import com.flower.mall.module.coupon.mapper.CouponProductMapper;
import com.flower.mall.module.coupon.mapper.UserCouponMapper;
import com.flower.mall.module.coupon.mapper.UserCouponProductMapper;
import com.flower.mall.module.product.entity.Product;
import com.flower.mall.module.product.mapper.ProductMapper;
import com.flower.mall.module.user.entity.User;
import com.flower.mall.module.user.mapper.UserMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CouponService {

    private static final long MAX_ISSUE_QUANTITY = 100_000_000L;

    private final CouponMapper couponMapper;
    private final CouponProductMapper couponProductMapper;
    private final CouponDistributionMapper couponDistributionMapper;
    private final UserCouponMapper userCouponMapper;
    private final UserCouponProductMapper userCouponProductMapper;
    private final ProductMapper productMapper;
    private final UserMapper userMapper;
    private final CouponFestivalService couponFestivalService;

    public List<CouponVO> listAll() {
        List<Coupon> coupons = couponMapper.selectList(Wrappers.<Coupon>lambdaQuery()
                .orderByDesc(Coupon::getStatus)
                .orderByDesc(Coupon::getId));
        Map<Long, List<Long>> productIdsByCoupon = loadCouponProductIds(
                coupons.stream().map(Coupon::getId).toList());
        Map<Long, Product> products = loadProducts(productIdsByCoupon.values().stream()
                .flatMap(Collection::stream).toList());
        Map<Long, CouponFestival> festivals = couponFestivalService.listByIds(
                        coupons.stream().map(Coupon::getFestivalId).toList()).stream()
                .collect(Collectors.toMap(CouponFestival::getId, Function.identity()));
        return coupons.stream()
                .map(coupon -> toCouponVO(coupon, productIdsByCoupon.getOrDefault(coupon.getId(), List.of()),
                        products, coupon.getFestivalId() == null ? null : festivals.get(coupon.getFestivalId())))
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
        if (request.getProductIds() != null) {
            replaceCouponProducts(coupon, request.getProductIds());
        } else if (CouponScopeType.PRODUCT.name().equals(coupon.getScopeType())) {
            Long existingLinks = couponProductMapper.selectCount(Wrappers.<CouponProduct>lambdaQuery()
                    .eq(CouponProduct::getCouponId, coupon.getId()));
            if (existingLinks == null || existingLinks == 0) {
                throw BusinessException.of(ErrorCode.COUPON_SCOPE_EMPTY);
            }
        } else {
            couponProductMapper.delete(Wrappers.<CouponProduct>lambdaQuery()
                    .eq(CouponProduct::getCouponId, coupon.getId()));
        }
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
                .and(wrapper -> wrapper.isNull(UserCoupon::getValidTo)
                        .or().gt(UserCoupon::getValidTo, now))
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
        Map<Long, DistributionStock> distributionStocks = loadDistributionStocks(coupons.stream()
                .map(UserCoupon::getDistributionId)
                .filter(Objects::nonNull)
                .toList());
        Set<Long> claimedDistributions =
                loadUserClaimedDistributionIds(userId, distributionStocks.keySet());
        Set<Long> seenDistributions = new HashSet<>();
        Set<Long> seenCouponIds = new HashSet<>();
        List<UserCoupon> claimable = coupons.stream()
                .filter(coupon -> isTemplateClaimable(templates.get(coupon.getCouponId()), now))
                .filter(coupon -> {
                    Long distributionId = coupon.getDistributionId();
                    if (distributionId == null) {
                        return true;
                    }
                    if (claimedDistributions.contains(distributionId)) {
                        return false;
                    }
                    DistributionStock stock = distributionStocks.get(distributionId);
                    if (stock == null || stock.remainingQuantity() <= 0) {
                        return false;
                    }
                    return seenDistributions.add(distributionId);
                })
                .filter(coupon -> seenCouponIds.add(coupon.getCouponId()))
                .toList();
        return toCustomerCouponVOs(claimable, distributionStocks);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED,
            noRollbackFor = CouponClaimExpiredException.class)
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
            throw new CouponClaimExpiredException();
        }
        if (userCoupon.getValidTo() != null && !userCoupon.getValidTo().isAfter(now)) {
            markExpired(userCoupon.getId());
            throw new CouponClaimExpiredException();
        }
        Coupon template = couponMapper.selectById(userCoupon.getCouponId());
        if (!isTemplateClaimable(template, now)) {
            throw BusinessException.of(ErrorCode.COUPON_NOT_CLAIMABLE);
        }
        if (userCoupon.getDistributionId() != null) {
            CouponDistribution distribution = couponDistributionMapper.selectByIdForUpdate(
                    userCoupon.getDistributionId());
            if (distribution == null) {
                throw BusinessException.of(ErrorCode.COUPON_DISTRIBUTION_NOT_FOUND);
            }
            Long userClaimed = userCouponMapper.selectCount(Wrappers.<UserCoupon>lambdaQuery()
                    .eq(UserCoupon::getDistributionId, distribution.getId())
                    .eq(UserCoupon::getUserId, userId)
                    .in(UserCoupon::getStatus,
                            UserCouponStatus.UNUSED.name(), UserCouponStatus.USED.name()));
            if (userClaimed != null && userClaimed > 0) {
                throw BusinessException.of(ErrorCode.COUPON_ALREADY_CLAIMED);
            }
            int quantity = distribution.getQuantity() == null
                    ? 1 : Math.max(1, distribution.getQuantity());
            Long claimed = userCouponMapper.selectCount(Wrappers.<UserCoupon>lambdaQuery()
                    .eq(UserCoupon::getDistributionId, distribution.getId())
                    .in(UserCoupon::getStatus,
                            UserCouponStatus.UNUSED.name(), UserCouponStatus.USED.name()));
            if (claimed != null && claimed >= quantity) {
                throw BusinessException.of(ErrorCode.COUPON_STOCK_EXHAUSTED);
            }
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

    @Transactional(isolation = Isolation.READ_COMMITTED)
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
                int code = exception.getCode();
                if (code != ErrorCode.COUPON_CLAIM_EXPIRED.getCode()
                        && code != ErrorCode.COUPON_NOT_CLAIMABLE.getCode()
                        && code != ErrorCode.COUPON_ALREADY_CLAIMED.getCode()
                        && code != ErrorCode.COUPON_STOCK_EXHAUSTED.getCode()) {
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

    public boolean isAvailableForIssue(Coupon coupon) {
        return isTemplateClaimable(coupon, LocalDateTime.now());
    }

    public LocalDateTime templateValidTo(Coupon coupon) {
        return effectiveTemplateValidity(coupon).validTo();
    }

    public long maxDistributionQuantity() {
        return MAX_ISSUE_QUANTITY;
    }

    public long maxOrderIssueQuantity() {
        return MAX_ISSUE_QUANTITY;
    }

    @Transactional
    public List<CustomerCouponVO> issue(Long orderId, Long userId, Long issuedBy, Long couponId,
                                        Integer quantity, Integer claimExpireMinutes) {
        Coupon coupon = getRequired(couponId);
        if (!CouponStatus.ENABLED.name().equals(coupon.getStatus())) {
            throw BusinessException.of(ErrorCode.COUPON_DISABLED);
        }
        User user = userMapper.selectById(userId);
        if (user == null) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "领券用户不存在");
        }
        LocalDateTime now = LocalDateTime.now();
        CouponValidity validity = resolveValidity(coupon, user, now);
        if (validity.validTo() != null && !validity.validTo().isAfter(now)) {
            throw BusinessException.of(ErrorCode.COUPON_DISABLED, "优惠券已过期，无法发放");
        }
        Long existing = userCouponMapper.selectCount(Wrappers.<UserCoupon>lambdaQuery()
                .eq(UserCoupon::getUserId, userId)
                .eq(UserCoupon::getSourceOrderId, orderId)
                .eq(UserCoupon::getCouponId, couponId));
        if (existing != null && existing > 0) {
            throw BusinessException.of(ErrorCode.COUPON_ALREADY_ISSUED);
        }
        LocalDateTime claimExpireAt = claimExpireMinutes == null || claimExpireMinutes <= 0
                ? null
                : now.plusMinutes(Math.min(claimExpireMinutes, 43200));
        assertClaimExpireAllowed(validity, claimExpireAt);
        int count = quantity == null || quantity <= 0 ? 1 : quantity;
        long maxQuantity = maxOrderIssueQuantity();
        if (count > maxQuantity) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST,
                    "发放数量不能超过1亿张");
        }
        List<Long> ids = new ArrayList<>();
        for (int index = 1; index <= count; index++) {
            UserCoupon userCoupon = createIssuedCoupon(coupon, user, orderId, issuedBy,
                    null, claimExpireAt, "ORDER", index);
            ids.add(userCoupon.getId());
        }
        List<UserCoupon> saved = userCouponMapper.selectBatchIds(ids).stream()
                .sorted(Comparator.comparing(UserCoupon::getId))
                .toList();
        return toCustomerCouponVOs(saved);
    }

    public UserCoupon createIssuedCoupon(Coupon coupon, User user, Long sourceOrderId, Long issuedBy,
                                         Long distributionId, LocalDateTime claimExpireAt,
                                         String sourceType, int issueSeq) {
        List<Long> productIds = loadCouponProductIds(List.of(coupon.getId()))
                .getOrDefault(coupon.getId(), List.of());
        if (CouponScopeType.PRODUCT.name().equals(coupon.getScopeType()) && productIds.isEmpty()) {
            throw BusinessException.of(ErrorCode.COUPON_SCOPE_EMPTY, "优惠券未配置可用商品，无法发放");
        }
        LocalDateTime now = LocalDateTime.now();
        CouponValidity validity = resolveValidity(coupon, user, now);
        if (validity.validTo() != null && !validity.validTo().isAfter(now)) {
            throw BusinessException.of(ErrorCode.COUPON_DISABLED, "优惠券已过期，无法发放");
        }
        assertClaimExpireAllowed(validity, claimExpireAt);
        UserCoupon userCoupon = new UserCoupon();
        userCoupon.setCouponId(coupon.getId());
        userCoupon.setUserId(user.getId());
        userCoupon.setName(coupon.getName());
        userCoupon.setThresholdAmount(coupon.getThresholdAmount());
        userCoupon.setDiscountAmount(coupon.getDiscountAmount());
        userCoupon.setScopeType(coupon.getScopeType());
        userCoupon.setValidFrom(validity.validFrom());
        userCoupon.setValidTo(validity.validTo());
        userCoupon.setClaimExpireAt(claimExpireAt);
        userCoupon.setSourceType(sourceType);
        userCoupon.setDistributionId(distributionId);
        userCoupon.setIssueSeq(issueSeq <= 0 ? 1 : issueSeq);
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
        Map<Long, DistributionStock> distributionStocks = loadDistributionStocks(coupons.stream()
                .map(UserCoupon::getDistributionId)
                .filter(Objects::nonNull)
                .toList());
        return toCustomerCouponVOs(coupons, distributionStocks);
    }

    private List<CustomerCouponVO> toCustomerCouponVOs(List<UserCoupon> coupons,
                                                       Map<Long, DistributionStock> distributionStocks) {
        if (coupons.isEmpty()) {
            return List.of();
        }
        Map<Long, List<Long>> productIds = loadUserCouponProductIds(
                coupons.stream().map(UserCoupon::getId).toList());
        Map<Long, Product> products = loadProducts(productIds.values().stream()
                .flatMap(Collection::stream).toList());
        Map<Long, CouponQuantityStat> quantityStats = loadQuantityStats(coupons.stream()
                .map(UserCoupon::getCouponId)
                .distinct()
                .toList());
        LocalDateTime now = LocalDateTime.now();
        return coupons.stream()
                .map(coupon -> {
                    CouponScopeType scope = CouponScopeType.valueOf(coupon.getScopeType());
                    UserCouponStatus status = effectiveStatus(coupon, now);
                    List<Long> ids = productIds.getOrDefault(coupon.getId(), List.of());
                    DistributionStock distributionStock = coupon.getDistributionId() == null
                            ? null : distributionStocks.get(coupon.getDistributionId());
                    long totalQuantity;
                    long remainingQuantity;
                    if (distributionStock != null) {
                        totalQuantity = distributionStock.totalQuantity();
                        remainingQuantity = distributionStock.remainingQuantity();
                    } else {
                        CouponQuantityStat quantity = quantityStats.get(coupon.getCouponId());
                        totalQuantity = quantity == null ? 1 : quantity.getTotalQuantity();
                        remainingQuantity = quantity == null
                                ? (status == UserCouponStatus.UNCLAIMED ? 1 : 0)
                                : quantity.getRemainingQuantity();
                    }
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
                            .totalQuantity(totalQuantity)
                            .remainingQuantity(remainingQuantity)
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

    private Map<Long, CouponQuantityStat> loadQuantityStats(List<Long> couponIds) {
        if (couponIds.isEmpty()) {
            return Map.of();
        }
        return userCouponMapper.selectQuantityStats(couponIds).stream()
                .collect(Collectors.toMap(CouponQuantityStat::getCouponId, Function.identity()));
    }

    private Map<Long, DistributionStock> loadDistributionStocks(
            Collection<Long> distributionIds) {
        List<Long> ids = distributionIds.stream().filter(Objects::nonNull).distinct().toList();
        if (ids.isEmpty()) {
            return Map.of();
        }
        Map<Long, CouponDistribution> distributions = couponDistributionMapper.selectBatchIds(ids)
                .stream()
                .collect(Collectors.toMap(CouponDistribution::getId, Function.identity()));
        Map<Long, List<UserCoupon>> rowsByDistribution = userCouponMapper.selectList(
                        Wrappers.<UserCoupon>lambdaQuery()
                                .in(UserCoupon::getDistributionId, ids))
                .stream()
                .collect(Collectors.groupingBy(UserCoupon::getDistributionId));
        Map<Long, DistributionStock> stocks = new LinkedHashMap<>();
        for (Long id : ids) {
            CouponDistribution distribution = distributions.get(id);
            if (distribution == null) {
                continue;
            }
            List<UserCoupon> rows = rowsByDistribution.getOrDefault(id, List.of());
            int quantity = distribution.getQuantity() == null
                    ? 1 : Math.max(1, distribution.getQuantity());
            long totalQuantity = quantity;
            long claimedQuantity = rows.stream()
                    .filter(row -> UserCouponStatus.UNUSED.name().equals(row.getStatus())
                            || UserCouponStatus.USED.name().equals(row.getStatus()))
                    .count();
            stocks.put(id, new DistributionStock(totalQuantity, claimedQuantity,
                    Math.max(0, totalQuantity - claimedQuantity)));
        }
        return stocks;
    }

    private Set<Long> loadUserClaimedDistributionIds(Long userId,
                                                     Collection<Long> distributionIds) {
        if (distributionIds.isEmpty()) {
            return Set.of();
        }
        return userCouponMapper.selectList(Wrappers.<UserCoupon>lambdaQuery()
                        .eq(UserCoupon::getUserId, userId)
                        .in(UserCoupon::getDistributionId, distributionIds)
                        .in(UserCoupon::getStatus,
                                UserCouponStatus.UNUSED.name(), UserCouponStatus.USED.name()))
                .stream()
                .map(UserCoupon::getDistributionId)
                .collect(Collectors.toSet());
    }

    private CouponVO toCouponVO(Coupon coupon, List<Long> productIds, Map<Long, Product> products) {
        CouponFestival festival = coupon.getFestivalId() == null
                ? null : couponFestivalService.getOptional(coupon.getFestivalId());
        return toCouponVO(coupon, productIds, products, festival);
    }

    private CouponVO toCouponVO(Coupon coupon, List<Long> productIds, Map<Long, Product> products,
                                CouponFestival festival) {
        CouponScopeType scope = CouponScopeType.valueOf(coupon.getScopeType());
        CouponStatus status = CouponStatus.valueOf(coupon.getStatus());
        CouponValidityType validityType = parseValidityTypeOrFixed(coupon.getValidityType());
        CouponValidity effective = effectiveTemplateValidity(coupon, festival, LocalDateTime.now());
        return CouponVO.builder()
                .id(coupon.getId())
                .name(coupon.getName())
                .thresholdAmount(coupon.getThresholdAmount())
                .discountAmount(coupon.getDiscountAmount())
                .scopeType(scope.name())
                .scopeTypeLabel(scope.getLabel())
                .status(status.name())
                .statusLabel(status.getLabel())
                .validityType(validityType.name())
                .validityTypeLabel(validityType.getLabel())
                .festivalId(coupon.getFestivalId())
                .festivalName(festival == null ? null : festival.getName())
                .registrationValidDays(coupon.getRegistrationValidDays())
                .validFrom(coupon.getValidFrom())
                .validTo(coupon.getValidTo())
                .effectiveValidFrom(effective.validFrom())
                .effectiveValidTo(effective.validTo())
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
        boolean existing = coupon.getId() != null;
        CouponScopeType scope = StringUtils.hasText(request.getScopeType())
                ? parseScope(request.getScopeType())
                : (existing && StringUtils.hasText(coupon.getScopeType())
                ? parseScope(coupon.getScopeType()) : CouponScopeType.ALL);
        CouponStatus status = request.getStatus() != null
                ? parseStatus(request.getStatus())
                : (existing && StringUtils.hasText(coupon.getStatus())
                ? parseStatus(coupon.getStatus()) : CouponStatus.ENABLED);
        BigDecimal threshold = request.getThresholdAmount() != null
                ? request.getThresholdAmount().setScale(2, RoundingMode.HALF_UP)
                : (existing && coupon.getThresholdAmount() != null
                ? coupon.getThresholdAmount().setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO);
        BigDecimal discount = request.getDiscountAmount() != null
                ? request.getDiscountAmount().setScale(2, RoundingMode.HALF_UP)
                : (existing && coupon.getDiscountAmount() != null
                ? coupon.getDiscountAmount().setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO);
        if (discount.compareTo(BigDecimal.ZERO) <= 0) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "优惠金额必须大于 0");
        }
        if (threshold.compareTo(BigDecimal.ZERO) < 0) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "使用门槛不能小于 0");
        }
        if (threshold.compareTo(BigDecimal.ZERO) > 0 && discount.compareTo(threshold) > 0) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "优惠金额不能高于使用门槛");
        }
        CouponValidityType validityType;
        if (StringUtils.hasText(request.getValidityType())) {
            validityType = parseValidityType(request.getValidityType());
        } else if (existing && StringUtils.hasText(coupon.getValidityType())) {
            validityType = parseValidityType(coupon.getValidityType());
        } else {
            validityType = CouponValidityType.FIXED;
        }
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime validFrom = request.getValidFrom() == null && existing
                ? coupon.getValidFrom() : request.getValidFrom();
        LocalDateTime validTo = request.getValidTo() == null && existing
                ? coupon.getValidTo() : request.getValidTo();
        boolean datesChanged = !Objects.equals(coupon.getValidFrom(), validFrom)
                || !Objects.equals(coupon.getValidTo(), validTo);
        if (validityType == CouponValidityType.FIXED) {
            if ((validFrom == null) != (validTo == null)) {
                throw BusinessException.of(ErrorCode.BAD_REQUEST, "请同时选择开始和结束时间");
            }
            if (validFrom != null) {
                if (!validTo.isAfter(validFrom)) {
                    throw BusinessException.of(ErrorCode.BAD_REQUEST, "结束时间必须晚于开始时间");
                }
                if (!existing || datesChanged) {
                    if (validFrom.isBefore(now.plusHours(1))) {
                        throw BusinessException.of(ErrorCode.BAD_REQUEST, "开始时间需晚于当前时间1小时");
                    }
                    if (validTo.isBefore(validFrom.plusMinutes(30))) {
                        throw BusinessException.of(ErrorCode.BAD_REQUEST, "有效期不能少于30分钟");
                    }
                }
            }
            coupon.setFestivalId(null);
            coupon.setRegistrationValidDays(null);
            coupon.setValidFrom(validFrom);
            coupon.setValidTo(validTo);
        } else if (validityType == CouponValidityType.REGISTRATION) {
            int days = request.getRegistrationValidDays() == null
                    ? 30 : request.getRegistrationValidDays();
            if (days < 1 || days > 3650) {
                throw BusinessException.of(ErrorCode.BAD_REQUEST, "注册后有效天数需在1到3650天之间");
            }
            coupon.setFestivalId(null);
            coupon.setRegistrationValidDays(days);
            coupon.setValidFrom(null);
            coupon.setValidTo(null);
        } else {
            if (request.getFestivalId() == null) {
                throw BusinessException.of(ErrorCode.BAD_REQUEST, "请选择节日");
            }
            couponFestivalService.getRequired(request.getFestivalId());
            coupon.setFestivalId(request.getFestivalId());
            coupon.setRegistrationValidDays(null);
            coupon.setValidFrom(null);
            coupon.setValidTo(null);
        }
        coupon.setName(request.getName().trim());
        coupon.setThresholdAmount(threshold);
        coupon.setDiscountAmount(discount);
        coupon.setScopeType(scope.name());
        coupon.setStatus(status.name());
        coupon.setValidityType(validityType.name());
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

    private CouponValidityType parseValidityType(String validityType) {
        if (!StringUtils.hasText(validityType)) {
            return CouponValidityType.FIXED;
        }
        try {
            return CouponValidityType.valueOf(validityType.trim().toUpperCase());
        } catch (IllegalArgumentException exception) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "有效期类型不合法");
        }
    }

    private CouponValidityType parseValidityTypeOrFixed(String validityType) {
        if (!StringUtils.hasText(validityType)) {
            return CouponValidityType.FIXED;
        }
        try {
            return CouponValidityType.valueOf(validityType);
        } catch (IllegalArgumentException exception) {
            return CouponValidityType.FIXED;
        }
    }

    private CouponValidity effectiveTemplateValidity(Coupon coupon) {
        CouponFestival festival = coupon.getFestivalId() == null
                ? null : couponFestivalService.getOptional(coupon.getFestivalId());
        return effectiveTemplateValidity(coupon, festival, LocalDateTime.now());
    }

    private CouponValidity effectiveTemplateValidity(Coupon coupon, CouponFestival festival,
                                                     LocalDateTime now) {
        CouponValidityType type = parseValidityTypeOrFixed(coupon.getValidityType());
        if (type == CouponValidityType.FESTIVAL && coupon.getFestivalId() != null) {
            if (festival != null) {
                CouponFestivalService.Occurrence occurrence =
                        couponFestivalService.resolveOccurrence(festival, now);
                return new CouponValidity(occurrence.validFrom(), occurrence.validTo());
            }
            return new CouponValidity(null, null);
        }
        return new CouponValidity(coupon.getValidFrom(), coupon.getValidTo());
    }

    private CouponValidity resolveValidity(Coupon coupon, User user, LocalDateTime now) {
        CouponValidityType type = parseValidityTypeOrFixed(coupon.getValidityType());
        if (type == CouponValidityType.REGISTRATION) {
            LocalDateTime from = user.getCreatedAt() == null ? now : user.getCreatedAt();
            int days = coupon.getRegistrationValidDays() == null
                    ? 30 : coupon.getRegistrationValidDays();
            return new CouponValidity(from, from.plusDays(days));
        }
        if (type == CouponValidityType.FESTIVAL) {
            if (coupon.getFestivalId() == null) {
                throw BusinessException.of(ErrorCode.BAD_REQUEST, "优惠券未配置节日");
            }
            CouponFestival festival = couponFestivalService.getRequired(coupon.getFestivalId());
            CouponFestivalService.Occurrence occurrence =
                    couponFestivalService.resolveOccurrence(festival, now);
            return new CouponValidity(occurrence.validFrom(), occurrence.validTo());
        }
        return new CouponValidity(coupon.getValidFrom(), coupon.getValidTo());
    }

    private void assertClaimExpireAllowed(CouponValidity validity, LocalDateTime claimExpireAt) {
        if (claimExpireAt != null && validity.validTo() != null
                && claimExpireAt.isAfter(validity.validTo())) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST,
                    "领取截止时间不能晚于优惠券有效期");
        }
    }

    private boolean isTemplateClaimable(Coupon coupon, LocalDateTime now) {
        if (coupon == null || !CouponStatus.ENABLED.name().equals(coupon.getStatus())) {
            return false;
        }
        CouponValidity validity;
        try {
            validity = effectiveTemplateValidity(coupon);
        } catch (BusinessException exception) {
            return false;
        }
        return validity.validTo() == null || validity.validTo().isAfter(now);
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
            if (coupon.getValidTo() != null && coupon.getValidTo().isBefore(now)) {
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

    private record CouponValidity(LocalDateTime validFrom, LocalDateTime validTo) {
    }

    private record DistributionStock(long totalQuantity, long claimedQuantity,
                                     long remainingQuantity) {
    }
}
