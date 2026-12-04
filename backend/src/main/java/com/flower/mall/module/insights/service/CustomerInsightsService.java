package com.flower.mall.module.insights.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.flower.mall.common.api.PageResult;
import com.flower.mall.common.enums.ActivityEventType;
import com.flower.mall.common.enums.UserRole;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.module.activity.entity.CustomerActivityEvent;
import com.flower.mall.module.activity.entity.CustomerOnlineSession;
import com.flower.mall.module.activity.mapper.CustomerActivityEventMapper;
import com.flower.mall.module.activity.mapper.CustomerOnlineSessionMapper;
import com.flower.mall.module.activity.service.CustomerActivityService;
import com.flower.mall.module.cart.entity.CartItem;
import com.flower.mall.module.cart.mapper.CartItemMapper;
import com.flower.mall.module.favorite.entity.UserFavorite;
import com.flower.mall.module.favorite.mapper.UserFavoriteMapper;
import com.flower.mall.module.insights.dto.CartInsightVO;
import com.flower.mall.module.insights.dto.CustomerInsightDetailVO;
import com.flower.mall.module.insights.dto.CustomerInsightVO;
import com.flower.mall.module.insights.dto.FavoriteInsightVO;
import com.flower.mall.module.insights.dto.InsightsOverviewVO;
import com.flower.mall.module.insights.dto.ProductInsightVO;
import com.flower.mall.module.insights.dto.ReviewInsightVO;
import com.flower.mall.module.product.entity.Product;
import com.flower.mall.module.product.mapper.ProductMapper;
import com.flower.mall.module.review.entity.Review;
import com.flower.mall.module.review.mapper.ReviewMapper;
import com.flower.mall.module.user.entity.User;
import com.flower.mall.module.user.mapper.UserMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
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
public class CustomerInsightsService {

    private final UserMapper userMapper;
    private final UserFavoriteMapper userFavoriteMapper;
    private final CartItemMapper cartItemMapper;
    private final ReviewMapper reviewMapper;
    private final ProductMapper productMapper;
    private final CustomerOnlineSessionMapper sessionMapper;
    private final CustomerActivityEventMapper eventMapper;

    public InsightsOverviewVO overview(LocalDate startDate, LocalDate endDate) {
        DateRange range = resolveRange(startDate, endDate);
        List<User> customers = customerList(null);
        RangeMetrics metrics = metrics(range);
        Set<Long> customerIds = customers.stream().map(User::getId).collect(Collectors.toSet());
        Set<Long> activeUsers = new HashSet<>(metrics.activeUserIds());
        activeUsers.retainAll(customerIds);
        Set<Long> onlineUsers = new HashSet<>(onlineUserIds());
        onlineUsers.retainAll(customerIds);

        long totalSeconds = activeUsers.stream()
                .mapToLong(userId -> metrics.onlineSeconds().getOrDefault(userId, 0L))
                .sum();
        long avgMinutes = activeUsers.isEmpty() ? 0 : totalSeconds / activeUsers.size() / 60;
        long totalViews = metrics.viewCounts().values().stream().mapToLong(Long::longValue).sum();
        long totalClicks = metrics.clickCounts().values().stream().mapToLong(Long::longValue).sum();
        BigDecimal onlineRate = customers.isEmpty() ? BigDecimal.ZERO
                : BigDecimal.valueOf(onlineUsers.size())
                .multiply(BigDecimal.valueOf(100))
                .divide(BigDecimal.valueOf(customers.size()), 1, RoundingMode.HALF_UP);

        long favoriteCount = userFavoriteMapper.selectCount(null);
        long cartItemCount = cartItemMapper.selectList(null).stream()
                .mapToLong(item -> item.getQuantity() == null ? 0 : item.getQuantity())
                .sum();
        long reviewCount = reviewMapper.selectCount(null);

        return InsightsOverviewVO.builder()
                .startDate(range.start())
                .endDate(range.end())
                .totalCustomers(customers.size())
                .activeCustomers(activeUsers.size())
                .onlineCustomers(onlineUsers.size())
                .onlineRate(onlineRate)
                .avgOnlineMinutes(avgMinutes)
                .totalViews(totalViews)
                .totalClicks(totalClicks)
                .favoriteCount(favoriteCount)
                .cartItemCount(cartItemCount)
                .reviewCount(reviewCount)
                .topViewedProducts(topProducts(metrics.events(), ActivityEventType.VIEW_PRODUCT, 5))
                .topClickedProducts(topProducts(metrics.events(), ActivityEventType.CLICK_PRODUCT, 5))
                .build();
    }

    public PageResult<CustomerInsightVO> customers(LocalDate startDate, LocalDate endDate,
                                                   String keyword, boolean onlineOnly,
                                                   int page, int size) {
        DateRange range = resolveRange(startDate, endDate);
        int safePage = Math.max(page, 1);
        int safeSize = Math.min(Math.max(size, 1), 100);
        List<User> customers = customerList(keyword);
        RangeMetrics metrics = metrics(range);
        Set<Long> onlineUsers = new HashSet<>(onlineUserIds());

        Map<Long, Long> favoriteCounts = new HashMap<>();
        for (UserFavorite favorite : userFavoriteMapper.selectList(null)) {
            favoriteCounts.merge(favorite.getUserId(), 1L, Long::sum);
        }
        Map<Long, Long> cartCounts = new HashMap<>();
        for (CartItem item : cartItemMapper.selectList(null)) {
            long quantity = item.getQuantity() == null ? 0 : item.getQuantity();
            cartCounts.merge(item.getUserId(), quantity, Long::sum);
        }
        Map<Long, Long> reviewCounts = new HashMap<>();
        for (Review review : reviewMapper.selectList(null)) {
            reviewCounts.merge(review.getUserId(), 1L, Long::sum);
        }

        List<CustomerInsightVO> records = customers.stream()
                .filter(user -> !onlineOnly || onlineUsers.contains(user.getId()))
                .map(user -> toCustomerInsight(user, metrics, onlineUsers.contains(user.getId()),
                        favoriteCounts.getOrDefault(user.getId(), 0L),
                        cartCounts.getOrDefault(user.getId(), 0L),
                        reviewCounts.getOrDefault(user.getId(), 0L)))
                .sorted(Comparator
                        .comparing(CustomerInsightVO::isOnline).reversed()
                        .thenComparing(CustomerInsightVO::getLastActiveAt,
                                Comparator.nullsLast(Comparator.reverseOrder()))
                        .thenComparing(vo -> vo.getViewCount() + vo.getClickCount(),
                                Comparator.reverseOrder())
                        .thenComparing(CustomerInsightVO::getUserId))
                .toList();

        int from = Math.min((safePage - 1) * safeSize, records.size());
        int to = Math.min(from + safeSize, records.size());
        return PageResult.of(records.subList(from, to), records.size(), safePage, safeSize);
    }

    public CustomerInsightDetailVO customer(Long userId, LocalDate startDate, LocalDate endDate) {
        DateRange range = resolveRange(startDate, endDate);
        User user = userMapper.selectById(userId);
        if (user == null || !UserRole.CUSTOMER.name().equals(user.getRole())) {
            throw BusinessException.of(ErrorCode.USER_NOT_FOUND);
        }
        RangeMetrics metrics = metrics(range);
        boolean online = onlineUserIds().contains(userId);

        List<UserFavorite> favorites = userFavoriteMapper.selectList(Wrappers.<UserFavorite>lambdaQuery()
                .eq(UserFavorite::getUserId, userId)
                .orderByDesc(UserFavorite::getId));
        List<CartItem> cartItems = cartItemMapper.selectList(Wrappers.<CartItem>lambdaQuery()
                .eq(CartItem::getUserId, userId)
                .orderByDesc(CartItem::getId));
        List<Review> reviews = reviewMapper.selectList(Wrappers.<Review>lambdaQuery()
                .eq(Review::getUserId, userId)
                .orderByDesc(Review::getId));

        Set<Long> productIds = new HashSet<>();
        favorites.forEach(item -> productIds.add(item.getProductId()));
        cartItems.forEach(item -> productIds.add(item.getProductId()));
        reviews.forEach(item -> productIds.add(item.getProductId()));
        metrics.events().stream()
                .filter(event -> userId.equals(event.getUserId()))
                .forEach(event -> productIds.add(event.getProductId()));
        Map<Long, Product> products = loadProducts(productIds);

        long cartCount = cartItems.stream()
                .mapToLong(item -> item.getQuantity() == null ? 0 : item.getQuantity())
                .sum();
        CustomerInsightVO customer = toCustomerInsight(user, metrics, online,
                favorites.size(), cartCount, reviews.size());

        List<ProductInsightVO> viewed = productEventCounts(metrics.events(), userId,
                ActivityEventType.VIEW_PRODUCT, 20, products);
        List<ProductInsightVO> clicked = productEventCounts(metrics.events(), userId,
                ActivityEventType.CLICK_PRODUCT, 20, products);

        List<FavoriteInsightVO> favoriteProducts = favorites.stream()
                .map(item -> {
                    Product product = products.get(item.getProductId());
                    return FavoriteInsightVO.builder()
                            .productId(item.getProductId())
                            .name(productName(product, item.getProductId()))
                            .imageUrl(product == null ? null : product.getImageUrl())
                            .price(product == null ? null : product.getPrice())
                            .createdAt(item.getCreatedAt())
                            .build();
                })
                .toList();

        List<CartInsightVO> cart = cartItems.stream()
                .map(item -> {
                    Product product = products.get(item.getProductId());
                    return CartInsightVO.builder()
                            .productId(item.getProductId())
                            .name(productName(product, item.getProductId()))
                            .imageUrl(product == null ? null : product.getImageUrl())
                            .price(product == null ? null : product.getPrice())
                            .quantity(item.getQuantity() == null ? 0 : item.getQuantity())
                            .createdAt(item.getCreatedAt())
                            .build();
                })
                .toList();

        List<ReviewInsightVO> reviewVOs = reviews.stream()
                .map(review -> {
                    Product product = products.get(review.getProductId());
                    return ReviewInsightVO.builder()
                            .id(review.getId())
                            .productId(review.getProductId())
                            .productName(productName(product, review.getProductId()))
                            .productImage(product == null ? null : product.getImageUrl())
                            .rating(review.getRating() == null ? 0 : review.getRating())
                            .content(review.getContent())
                            .reply(review.getReply())
                            .createdAt(review.getCreatedAt())
                            .build();
                })
                .toList();

        return CustomerInsightDetailVO.builder()
                .customer(customer)
                .viewedProducts(viewed)
                .clickedProducts(clicked)
                .favoriteProducts(favoriteProducts)
                .cartItems(cart)
                .reviews(reviewVOs)
                .build();
    }

    private CustomerInsightVO toCustomerInsight(User user, RangeMetrics metrics, boolean online,
                                                long favoriteCount, long cartCount, long reviewCount) {
        return CustomerInsightVO.builder()
                .userId(user.getId())
                .username(user.getUsername())
                .nickname(user.getNickname())
                .phone(user.getPhone())
                .avatarUrl(user.getAvatarUrl())
                .status(user.getStatus())
                .online(online)
                .onlineMinutes(metrics.onlineSeconds().getOrDefault(user.getId(), 0L) / 60)
                .lastActiveAt(metrics.lastActiveAt().get(user.getId()))
                .viewCount(metrics.viewCounts().getOrDefault(user.getId(), 0L))
                .clickCount(metrics.clickCounts().getOrDefault(user.getId(), 0L))
                .favoriteCount(favoriteCount)
                .cartCount(cartCount)
                .reviewCount(reviewCount)
                .build();
    }

    private List<ProductInsightVO> topProducts(List<CustomerActivityEvent> events,
                                               ActivityEventType type, int limit) {
        Map<Long, Long> counts = new LinkedHashMap<>();
        Map<Long, LocalDateTime> lastActive = new HashMap<>();
        for (CustomerActivityEvent event : events) {
            if (!type.name().equals(event.getEventType())) {
                continue;
            }
            counts.merge(event.getProductId(), 1L, Long::sum);
            lastActive.merge(event.getProductId(), event.getCreatedAt(),
                    (left, right) -> left.isAfter(right) ? left : right);
        }
        Map<Long, Product> products = loadProducts(counts.keySet());
        return counts.entrySet().stream()
                .sorted(Map.Entry.<Long, Long>comparingByValue().reversed()
                        .thenComparing(Map.Entry.comparingByKey()))
                .limit(limit)
                .map(entry -> {
                    Product product = products.get(entry.getKey());
                    return ProductInsightVO.builder()
                            .productId(entry.getKey())
                            .name(productName(product, entry.getKey()))
                            .imageUrl(product == null ? null : product.getImageUrl())
                            .count(entry.getValue())
                            .lastActiveAt(lastActive.get(entry.getKey()))
                            .build();
                })
                .toList();
    }

    private List<ProductInsightVO> productEventCounts(List<CustomerActivityEvent> events, Long userId,
                                                      ActivityEventType type, int limit,
                                                      Map<Long, Product> products) {
        Map<Long, Long> counts = new LinkedHashMap<>();
        Map<Long, LocalDateTime> lastActive = new HashMap<>();
        for (CustomerActivityEvent event : events) {
            if (!userId.equals(event.getUserId()) || !type.name().equals(event.getEventType())) {
                continue;
            }
            counts.merge(event.getProductId(), 1L, Long::sum);
            lastActive.merge(event.getProductId(), event.getCreatedAt(),
                    (left, right) -> left.isAfter(right) ? left : right);
        }
        return counts.entrySet().stream()
                .sorted(Map.Entry.<Long, Long>comparingByValue().reversed()
                        .thenComparing(Map.Entry.comparingByKey()))
                .limit(limit)
                .map(entry -> {
                    Product product = products.get(entry.getKey());
                    return ProductInsightVO.builder()
                            .productId(entry.getKey())
                            .name(productName(product, entry.getKey()))
                            .imageUrl(product == null ? null : product.getImageUrl())
                            .count(entry.getValue())
                            .lastActiveAt(lastActive.get(entry.getKey()))
                            .build();
                })
                .toList();
    }

    private RangeMetrics metrics(DateRange range) {
        List<CustomerActivityEvent> events = eventMapper.selectList(
                Wrappers.<CustomerActivityEvent>lambdaQuery()
                        .ge(CustomerActivityEvent::getCreatedAt, range.from())
                        .lt(CustomerActivityEvent::getCreatedAt, range.to())
                        .orderByAsc(CustomerActivityEvent::getCreatedAt));
        List<CustomerOnlineSession> sessions = sessionMapper.selectList(
                Wrappers.<CustomerOnlineSession>lambdaQuery()
                        .lt(CustomerOnlineSession::getStartedAt, range.to())
                        .ge(CustomerOnlineSession::getLastHeartbeatAt, range.from())
                        .orderByAsc(CustomerOnlineSession::getStartedAt));

        Map<Long, Long> onlineSeconds = new HashMap<>();
        Map<Long, LocalDateTime> lastActive = new HashMap<>();
        Set<Long> activeUsers = new HashSet<>();
        for (CustomerOnlineSession session : sessions) {
            LocalDateTime sessionEnd = session.getEndedAt() != null
                    ? session.getEndedAt() : session.getLastHeartbeatAt();
            if (session.getStartedAt() == null || sessionEnd == null) {
                continue;
            }
            LocalDateTime start = session.getStartedAt().isBefore(range.from())
                    ? range.from() : session.getStartedAt();
            LocalDateTime end = sessionEnd.isAfter(range.to()) ? range.to() : sessionEnd;
            if (end.isAfter(start)) {
                long seconds = Duration.between(start, end).getSeconds();
                onlineSeconds.merge(session.getUserId(), Math.max(seconds, 0), Long::sum);
            }
            if (sessionEnd.isBefore(range.to())) {
                lastActive.merge(session.getUserId(), sessionEnd,
                        (left, right) -> left.isAfter(right) ? left : right);
            }
            activeUsers.add(session.getUserId());
        }

        Map<Long, Long> viewCounts = new HashMap<>();
        Map<Long, Long> clickCounts = new HashMap<>();
        for (CustomerActivityEvent event : events) {
            if (ActivityEventType.VIEW_PRODUCT.name().equals(event.getEventType())) {
                viewCounts.merge(event.getUserId(), 1L, Long::sum);
            } else if (ActivityEventType.CLICK_PRODUCT.name().equals(event.getEventType())) {
                clickCounts.merge(event.getUserId(), 1L, Long::sum);
            }
            activeUsers.add(event.getUserId());
            lastActive.merge(event.getUserId(), event.getCreatedAt(),
                    (left, right) -> left.isAfter(right) ? left : right);
        }
        return new RangeMetrics(events, onlineSeconds, viewCounts, clickCounts, lastActive, activeUsers);
    }

    private Set<Long> onlineUserIds() {
        LocalDateTime threshold = LocalDateTime.now()
                .minusSeconds(CustomerActivityService.ONLINE_TIMEOUT_SECONDS);
        return sessionMapper.selectList(Wrappers.<CustomerOnlineSession>lambdaQuery()
                        .isNull(CustomerOnlineSession::getEndedAt)
                        .ge(CustomerOnlineSession::getLastHeartbeatAt, threshold))
                .stream()
                .map(CustomerOnlineSession::getUserId)
                .collect(Collectors.toSet());
    }

    private List<User> customerList(String keyword) {
        String search = StringUtils.hasText(keyword) ? keyword.trim().toLowerCase() : null;
        return userMapper.selectList(Wrappers.<User>lambdaQuery()
                        .eq(User::getRole, UserRole.CUSTOMER.name())
                        .orderByAsc(User::getId))
                .stream()
                .filter(user -> search == null
                        || containsIgnoreCase(user.getUsername(), search)
                        || containsIgnoreCase(user.getNickname(), search)
                        || containsIgnoreCase(user.getPhone(), search))
                .toList();
    }

    private boolean containsIgnoreCase(String value, String search) {
        return value != null && value.toLowerCase().contains(search);
    }

    private Map<Long, Product> loadProducts(Collection<Long> productIds) {
        List<Long> ids = productIds.stream().filter(Objects::nonNull).distinct().toList();
        if (ids.isEmpty()) {
            return Map.of();
        }
        return productMapper.selectBatchIds(ids).stream()
                .collect(Collectors.toMap(Product::getId, Function.identity()));
    }

    private String productName(Product product, Long productId) {
        return product == null ? "商品 #" + productId : product.getName();
    }

    private DateRange resolveRange(LocalDate startDate, LocalDate endDate) {
        LocalDate today = LocalDate.now();
        LocalDate start;
        LocalDate end;
        if (startDate == null && endDate == null) {
            start = today.minusDays(6);
            end = today;
        } else {
            start = startDate != null ? startDate : endDate;
            end = endDate != null ? endDate : startDate;
        }
        if (start.isAfter(end)) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "开始日期不能晚于结束日期");
        }
        if (ChronoUnit.DAYS.between(start, end) > 365) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "统计时间范围不能超过366天");
        }
        return new DateRange(start, end, start.atStartOfDay(), end.plusDays(1).atStartOfDay());
    }

    private record DateRange(LocalDate start, LocalDate end, LocalDateTime from, LocalDateTime to) {
    }

    private record RangeMetrics(List<CustomerActivityEvent> events,
                                Map<Long, Long> onlineSeconds,
                                Map<Long, Long> viewCounts,
                                Map<Long, Long> clickCounts,
                                Map<Long, LocalDateTime> lastActiveAt,
                                Set<Long> activeUserIds) {
    }
}
