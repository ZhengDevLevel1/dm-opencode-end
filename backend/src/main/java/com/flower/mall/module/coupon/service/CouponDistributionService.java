package com.flower.mall.module.coupon.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.flower.mall.common.api.PageResult;
import com.flower.mall.common.enums.CouponScopeType;
import com.flower.mall.common.enums.CouponStatus;
import com.flower.mall.common.enums.DistributionAudienceType;
import com.flower.mall.common.enums.UserCouponStatus;
import com.flower.mall.common.enums.UserRole;
import com.flower.mall.common.enums.UserStatus;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.module.coupon.dto.CouponDistributionSaveRequest;
import com.flower.mall.module.coupon.dto.CouponDistributionUserVO;
import com.flower.mall.module.coupon.dto.CouponDistributionVO;
import com.flower.mall.module.coupon.entity.Coupon;
import com.flower.mall.module.coupon.entity.CouponDistribution;
import com.flower.mall.module.coupon.entity.CouponDistributionUser;
import com.flower.mall.module.coupon.entity.UserCoupon;
import com.flower.mall.module.coupon.entity.UserCouponProduct;
import com.flower.mall.module.coupon.mapper.CouponDistributionMapper;
import com.flower.mall.module.coupon.mapper.CouponDistributionUserMapper;
import com.flower.mall.module.coupon.mapper.CouponMapper;
import com.flower.mall.module.coupon.mapper.UserCouponMapper;
import com.flower.mall.module.coupon.mapper.UserCouponProductMapper;
import com.flower.mall.module.user.dto.UserVO;
import com.flower.mall.module.user.entity.User;
import com.flower.mall.module.user.mapper.UserMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class CouponDistributionService {

    private static final int DEFAULT_CLAIM_MINUTES = 60;
    private static final int MAX_CLAIM_MINUTES = 43200;
    private static final List<String> RECIPIENT_ROLES = List.of(
            UserRole.CUSTOMER.name(), UserRole.STAFF.name(), UserRole.ADMIN.name());

    private final CouponDistributionMapper distributionMapper;
    private final CouponDistributionUserMapper distributionUserMapper;
    private final CouponMapper couponMapper;
    private final UserCouponMapper userCouponMapper;
    private final UserCouponProductMapper userCouponProductMapper;
    private final UserMapper userMapper;
    private final CouponService couponService;
    private final PlatformTransactionManager transactionManager;

    public List<CouponDistributionVO> list() {
        List<CouponDistribution> distributions = distributionMapper.selectList(
                Wrappers.<CouponDistribution>lambdaQuery()
                        .orderByDesc(CouponDistribution::getId));
        return toVOs(distributions);
    }

    public PageResult<CouponDistributionVO> page(long page, long size) {
        Page<CouponDistribution> request = com.flower.mall.common.api.PageUtils.of(page, size);
        IPage<CouponDistribution> result = distributionMapper.selectPage(request,
                Wrappers.<CouponDistribution>lambdaQuery()
                        .orderByDesc(CouponDistribution::getId));
        return new PageResult<>(toVOs(result.getRecords()), result.getTotal(),
                result.getCurrent(), result.getSize(), result.getPages());
    }

    private List<CouponDistributionVO> toVOs(List<CouponDistribution> distributions) {
        if (distributions.isEmpty()) {
            return List.of();
        }
        Map<Long, Coupon> coupons = couponMapper.selectBatchIds(distributions.stream()
                        .map(CouponDistribution::getCouponId)
                        .distinct()
                        .toList())
                .stream()
                .collect(Collectors.toMap(Coupon::getId, Function.identity()));
        Set<Long> creatorIds = distributions.stream()
                .map(CouponDistribution::getCreatedBy)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<Long, User> creators = creatorIds.isEmpty()
                ? Map.of()
                : userMapper.selectBatchIds(creatorIds).stream()
                        .collect(Collectors.toMap(User::getId, Function.identity()));
        List<Long> distributionIds = distributions.stream()
                .map(CouponDistribution::getId)
                .toList();
        Map<Long, List<UserCoupon>> userCoupons = userCouponMapper.selectList(
                        Wrappers.<UserCoupon>lambdaQuery()
                                .in(UserCoupon::getDistributionId, distributionIds))
                .stream()
                .collect(Collectors.groupingBy(UserCoupon::getDistributionId,
                        LinkedHashMap::new, Collectors.toList()));
        Map<Long, List<User>> specifiedUsers = loadSpecifiedUsers(distributions);
        LocalDateTime now = LocalDateTime.now();
        List<CouponDistributionVO> result = new ArrayList<>();
        for (CouponDistribution distribution : distributions) {
            Coupon coupon = coupons.get(distribution.getCouponId());
            User creator = creators.get(distribution.getCreatedBy());
            result.add(toVO(distribution, coupon, creator,
                    userCoupons.getOrDefault(distribution.getId(), List.of()), now,
                    specifiedUsers.getOrDefault(distribution.getId(), List.of())));
        }
        return result;
    }

    private Map<Long, List<User>> loadSpecifiedUsers(List<CouponDistribution> distributions) {
        List<Long> specifiedIds = distributions.stream()
                .filter(distribution -> DistributionAudienceType.SPECIFIED.name()
                        .equals(distribution.getAudienceType()))
                .map(CouponDistribution::getId)
                .toList();
        if (specifiedIds.isEmpty()) {
            return Map.of();
        }
        List<CouponDistributionUser> links = distributionUserMapper.selectList(
                Wrappers.<CouponDistributionUser>lambdaQuery()
                        .in(CouponDistributionUser::getDistributionId, specifiedIds)
                        .orderByAsc(CouponDistributionUser::getId));
        Set<Long> userIds = links.stream()
                .map(CouponDistributionUser::getUserId)
                .collect(Collectors.toSet());
        if (userIds.isEmpty()) {
            return Map.of();
        }
        Map<Long, User> users = userMapper.selectBatchIds(userIds).stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));
        Map<Long, List<User>> result = new LinkedHashMap<>();
        for (CouponDistributionUser link : links) {
            User user = users.get(link.getUserId());
            if (user == null) {
                continue;
            }
            result.computeIfAbsent(link.getDistributionId(), key -> new ArrayList<>()).add(user);
        }
        return result;
    }

    @Transactional
    public CouponDistributionVO create(CouponDistributionSaveRequest request) {
        Coupon coupon = couponService.getRequiredCoupon(request.getCouponId());
        LocalDateTime now = LocalDateTime.now();
        if (!CouponStatus.ENABLED.name().equals(coupon.getStatus())) {
            throw BusinessException.of(ErrorCode.COUPON_DISABLED);
        }
        if (!couponService.isAvailableForIssue(coupon)) {
            throw BusinessException.of(ErrorCode.COUPON_DISABLED, "优惠券已过期，无法发放");
        }
        DistributionAudienceType audience = parseAudience(request.getAudienceType());
        int claimMinutes = request.getClaimExpireMinutes() == null
                ? DEFAULT_CLAIM_MINUTES : request.getClaimExpireMinutes();
        if (claimMinutes < 1 || claimMinutes > MAX_CLAIM_MINUTES) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "领取截止时间需在1分钟到30天之间");
        }
        int quantity = request.getQuantity() == null ? 1 : request.getQuantity();
        long maxQuantity = couponService.maxDistributionQuantity();
        if (quantity < 1 || quantity > maxQuantity) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST,
                    "发放总数量需在1到1亿张之间");
        }
        LocalDateTime templateValidTo = couponService.templateValidTo(coupon);
        if (templateValidTo != null && now.plusMinutes(claimMinutes).isAfter(templateValidTo)) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST,
                    "领取截止时间不能晚于优惠券有效期");
        }
        CouponDistribution distribution = new CouponDistribution();
        distribution.setCouponId(coupon.getId());
        distribution.setTitle(StringUtils.hasText(request.getTitle())
                ? request.getTitle().trim() : coupon.getName());
        distribution.setAudienceType(audience.name());
        distribution.setClaimExpireMinutes(claimMinutes);
        distribution.setQuantity(quantity);
        distribution.setRemark(StringUtils.hasText(request.getRemark())
                ? request.getRemark().trim() : null);
        distribution.setCreatedBy(SecurityUtils.currentUserId());
        distributionMapper.insert(distribution);

        List<User> recipients = resolveRecipients(audience, request.getUserIds());
        List<UserCoupon> issued = issueForUsers(distribution, coupon, recipients, now);
        Set<Long> issuedUserIds = issued.stream()
                .map(UserCoupon::getUserId)
                .collect(Collectors.toSet());
        List<User> specifiedUsers = audience == DistributionAudienceType.SPECIFIED
                ? recipients.stream()
                        .filter(user -> issuedUserIds.contains(user.getId()))
                        .toList()
                : List.of();
        return toVO(distributionMapper.selectById(distribution.getId()),
                coupon, userMapper.selectById(distribution.getCreatedBy()), issued, LocalDateTime.now(),
                specifiedUsers);
    }

    @Transactional
    public void delete(Long id) {
        CouponDistribution distribution = distributionMapper.selectByIdForUpdate(id);
        if (distribution == null) {
            throw BusinessException.of(ErrorCode.COUPON_DISTRIBUTION_NOT_FOUND);
        }
        List<UserCoupon> unclaimed = userCouponMapper.selectList(Wrappers.<UserCoupon>lambdaQuery()
                .eq(UserCoupon::getDistributionId, distribution.getId())
                .eq(UserCoupon::getStatus, UserCouponStatus.UNCLAIMED.name()));
        if (!unclaimed.isEmpty()) {
            List<Long> userCouponIds = unclaimed.stream().map(UserCoupon::getId).toList();
            userCouponProductMapper.delete(Wrappers.<UserCouponProduct>lambdaQuery()
                    .in(UserCouponProduct::getUserCouponId, userCouponIds));
            userCouponMapper.deleteBatchIds(userCouponIds);
        }
        distributionUserMapper.delete(Wrappers.<CouponDistributionUser>lambdaQuery()
                .eq(CouponDistributionUser::getDistributionId, id));
        distributionMapper.deleteById(id);
    }

    @Transactional
    public void issueNewUserCoupons(Long userId) {
        List<CouponDistribution> distributions = distributionMapper.selectList(
                Wrappers.<CouponDistribution>lambdaQuery()
                        .eq(CouponDistribution::getAudienceType,
                                DistributionAudienceType.NEW.name())
                        .orderByAsc(CouponDistribution::getId));
        if (distributions.isEmpty()) {
            return;
        }
        LocalDateTime now = LocalDateTime.now();
        TransactionTemplate nested = new TransactionTemplate(transactionManager);
        nested.setPropagationBehavior(TransactionDefinition.PROPAGATION_NESTED);
        for (CouponDistribution distribution : distributions) {
            try {
                nested.executeWithoutResult(status -> issueForNewUser(distribution, userId, now));
            } catch (Exception exception) {
                log.warn("新用户优惠券发放失败: userId={}, distributionId={}",
                        userId, distribution.getId(), exception);
            }
        }
    }

    private void issueForNewUser(CouponDistribution distribution, Long userId, LocalDateTime now) {
        CouponDistribution locked = distributionMapper.selectByIdForUpdate(distribution.getId());
        if (locked == null || !DistributionAudienceType.NEW.name().equals(locked.getAudienceType())) {
            return;
        }
        Coupon coupon = couponMapper.selectById(locked.getCouponId());
        if (!couponService.isAvailableForIssue(coupon)) {
            return;
        }
        Long existing = userCouponMapper.selectCount(Wrappers.<UserCoupon>lambdaQuery()
                .eq(UserCoupon::getUserId, userId)
                .eq(UserCoupon::getCouponId, locked.getCouponId())
                .eq(UserCoupon::getStatus, UserCouponStatus.UNCLAIMED.name())
                .and(wrapper -> wrapper.isNull(UserCoupon::getClaimExpireAt)
                        .or().gt(UserCoupon::getClaimExpireAt, now)));
        if (existing != null && existing > 0) {
            return;
        }
        Long recipient = distributionUserMapper.selectCount(
                Wrappers.<CouponDistributionUser>lambdaQuery()
                        .eq(CouponDistributionUser::getDistributionId, locked.getId())
                        .eq(CouponDistributionUser::getUserId, userId));
        if (recipient != null && recipient > 0) {
            return;
        }
        int quantity = locked.getQuantity() == null
                ? 1 : Math.max(1, locked.getQuantity());
        Long claimedCount = userCouponMapper.selectCount(Wrappers.<UserCoupon>lambdaQuery()
                .eq(UserCoupon::getDistributionId, locked.getId())
                .in(UserCoupon::getStatus,
                        UserCouponStatus.UNUSED.name(), UserCouponStatus.USED.name()));
        if (claimedCount != null && claimedCount >= quantity) {
            return;
        }
        User user = userMapper.selectById(userId);
        if (user == null) {
            return;
        }
        couponService.createIssuedCoupon(coupon, user, null,
                locked.getCreatedBy(), locked.getId(),
                now.plusMinutes(locked.getClaimExpireMinutes()),
                "DISTRIBUTION", 1);
        CouponDistributionUser link = new CouponDistributionUser();
        link.setDistributionId(locked.getId());
        link.setUserId(userId);
        link.setCreatedAt(now);
        distributionUserMapper.insert(link);
    }

    public List<UserVO> searchCustomers(String keyword) {
        LambdaQueryWrapper<User> query = Wrappers.<User>lambdaQuery()
                .in(User::getRole, RECIPIENT_ROLES)
                .eq(User::getStatus, UserStatus.ENABLED.name());
        if (StringUtils.hasText(keyword)) {
            String value = keyword.trim();
            query.and(wrapper -> wrapper.like(User::getUsername, value)
                    .or().like(User::getNickname, value)
                    .or().like(User::getPhone, value)
                    .or().like(User::getEmail, value));
        }
        query.orderByDesc(User::getCreatedAt).last("LIMIT 20");
        return userMapper.selectList(query).stream().map(UserVO::from).toList();
    }

    private List<User> resolveRecipients(DistributionAudienceType audience, List<Long> userIds) {
        if (audience == DistributionAudienceType.NEW) {
            return List.of();
        }
        if (audience == DistributionAudienceType.ALL) {
            return userMapper.selectList(Wrappers.<User>lambdaQuery()
                    .in(User::getRole, RECIPIENT_ROLES)
                    .eq(User::getStatus, UserStatus.ENABLED.name()));
        }
        List<Long> ids = userIds == null ? List.of() : userIds.stream()
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        if (ids.isEmpty()) {
            throw BusinessException.of(ErrorCode.COUPON_DISTRIBUTION_USER_EMPTY);
        }
        List<User> users = userMapper.selectList(Wrappers.<User>lambdaQuery()
                .in(User::getId, ids)
                .in(User::getRole, RECIPIENT_ROLES)
                .eq(User::getStatus, UserStatus.ENABLED.name()));
        if (users.size() != ids.size()) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "部分用户不存在或不可发放优惠券");
        }
        return users;
    }

    private List<UserCoupon> issueForUsers(CouponDistribution distribution, Coupon coupon,
                                           List<User> recipients, LocalDateTime now) {
        if (recipients.isEmpty()) {
            return List.of();
        }
        List<Long> recipientIds = recipients.stream().map(User::getId).toList();
        Set<Long> existing = userCouponMapper.selectList(Wrappers.<UserCoupon>lambdaQuery()
                        .eq(UserCoupon::getCouponId, coupon.getId())
                        .eq(UserCoupon::getStatus, UserCouponStatus.UNCLAIMED.name())
                        .and(wrapper -> wrapper.isNull(UserCoupon::getClaimExpireAt)
                                .or().gt(UserCoupon::getClaimExpireAt, now))
                        .in(UserCoupon::getUserId, recipientIds))
                .stream()
                .map(UserCoupon::getUserId)
                .collect(Collectors.toSet());
        LocalDateTime claimExpireAt = now.plusMinutes(distribution.getClaimExpireMinutes());
        List<UserCoupon> issued = new ArrayList<>();
        for (User user : recipients) {
            if (existing.contains(user.getId())) {
                continue;
            }
            issued.add(couponService.createIssuedCoupon(coupon, user, null,
                    distribution.getCreatedBy(), distribution.getId(), claimExpireAt,
                    "DISTRIBUTION", 1));
            CouponDistributionUser link = new CouponDistributionUser();
            link.setDistributionId(distribution.getId());
            link.setUserId(user.getId());
            link.setCreatedAt(now);
            distributionUserMapper.insert(link);
        }
        return issued;
    }

    private CouponDistributionVO toVO(CouponDistribution distribution, Coupon coupon, User creator,
                                      Collection<UserCoupon> userCoupons, LocalDateTime now,
                                      List<User> specifiedUsers) {
        UserCoupon snapshot = userCoupons.stream()
                .min(Comparator.comparing(UserCoupon::getId))
                .orElse(null);
        DistributionAudienceType audience = parseAudience(distribution.getAudienceType());
        long claimed = userCoupons.stream()
                .filter(userCoupon -> {
                    UserCouponStatus status = effectiveStatus(userCoupon, now);
                    return status == UserCouponStatus.UNUSED || status == UserCouponStatus.USED;
                })
                .count();
        long used = userCoupons.stream()
                .filter(userCoupon -> effectiveStatus(userCoupon, now) == UserCouponStatus.USED)
                .count();
        CouponScopeType scope = snapshot == null
                ? (coupon == null ? CouponScopeType.ALL
                        : CouponScopeType.valueOf(coupon.getScopeType()))
                : CouponScopeType.valueOf(snapshot.getScopeType());
        String couponName = snapshot == null
                ? (coupon == null ? distribution.getTitle() : coupon.getName())
                : snapshot.getName();
        BigDecimal thresholdAmount = snapshot == null
                ? (coupon == null ? null : coupon.getThresholdAmount())
                : snapshot.getThresholdAmount();
        BigDecimal discountAmount = snapshot == null
                ? (coupon == null ? null : coupon.getDiscountAmount())
                : snapshot.getDiscountAmount();
        LocalDateTime validFrom = snapshot == null
                ? (coupon == null ? null : coupon.getValidFrom())
                : snapshot.getValidFrom();
        LocalDateTime validTo = snapshot == null
                ? (coupon == null ? null : coupon.getValidTo())
                : snapshot.getValidTo();
        int quantity = distribution.getQuantity() == null
                ? 1 : Math.max(1, distribution.getQuantity());
        long issued = quantity;
        return CouponDistributionVO.builder()
                .id(distribution.getId())
                .couponId(distribution.getCouponId())
                .couponName(couponName)
                .couponScopeType(scope.name())
                .couponScopeTypeLabel(scope.getLabel())
                .thresholdAmount(thresholdAmount)
                .discountAmount(discountAmount)
                .validFrom(validFrom)
                .validTo(validTo)
                .title(distribution.getTitle())
                .audienceType(audience.name())
                .audienceTypeLabel(audience.getLabel())
                .specifiedUsers(audience == DistributionAudienceType.SPECIFIED
                        ? specifiedUsers.stream().map(CouponDistributionUserVO::from).toList()
                        : List.of())
                .claimExpireMinutes(distribution.getClaimExpireMinutes())
                .quantity(distribution.getQuantity())
                .remark(distribution.getRemark())
                .createdBy(distribution.getCreatedBy())
                .createdByName(creator == null ? null : creator.getNickname())
                .createdAt(distribution.getCreatedAt())
                .recipientCount(userCoupons.stream()
                        .map(UserCoupon::getUserId)
                        .distinct()
                        .count())
                .issuedCount(issued)
                .claimedCount(claimed)
                .usedCount(used)
                .build();
    }

    private UserCouponStatus effectiveStatus(UserCoupon coupon, LocalDateTime now) {
        UserCouponStatus status;
        try {
            status = UserCouponStatus.valueOf(coupon.getStatus());
        } catch (IllegalArgumentException exception) {
            return UserCouponStatus.EXPIRED;
        }
        if (status == UserCouponStatus.USED || status == UserCouponStatus.EXPIRED) {
            return status;
        }
        if (status == UserCouponStatus.UNCLAIMED) {
            return coupon.getClaimExpireAt() != null && !coupon.getClaimExpireAt().isAfter(now)
                    ? UserCouponStatus.EXPIRED : UserCouponStatus.UNCLAIMED;
        }
        return coupon.getValidTo() != null && coupon.getValidTo().isBefore(now)
                ? UserCouponStatus.EXPIRED : UserCouponStatus.UNUSED;
    }

    private CouponDistribution getRequired(Long id) {
        CouponDistribution distribution = distributionMapper.selectById(id);
        if (distribution == null) {
            throw BusinessException.of(ErrorCode.COUPON_DISTRIBUTION_NOT_FOUND);
        }
        return distribution;
    }

    private DistributionAudienceType parseAudience(String audienceType) {
        try {
            return StringUtils.hasText(audienceType)
                    ? DistributionAudienceType.valueOf(audienceType.trim().toUpperCase(Locale.ROOT))
                    : DistributionAudienceType.ALL;
        } catch (IllegalArgumentException exception) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "发放对象不合法");
        }
    }
}
