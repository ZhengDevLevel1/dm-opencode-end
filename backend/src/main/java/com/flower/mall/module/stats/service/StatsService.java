package com.flower.mall.module.stats.service;

import com.flower.mall.common.enums.OrderStatus;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.module.metric.service.MetricConfigService;
import com.flower.mall.module.stats.dto.CategorySalesRow;
import com.flower.mall.module.stats.dto.CategorySalesVO;
import com.flower.mall.module.stats.dto.OrderStatusRow;
import com.flower.mall.module.stats.dto.OrderStatusVO;
import com.flower.mall.module.stats.dto.OverviewStatsVO;
import com.flower.mall.module.stats.dto.SalesTrendRow;
import com.flower.mall.module.stats.dto.SalesTrendVO;
import com.flower.mall.module.stats.dto.StaffCompletionRow;
import com.flower.mall.module.stats.dto.StaffCompletionVO;
import com.flower.mall.module.stats.dto.TopProductRow;
import com.flower.mall.module.stats.dto.TopProductVO;
import com.flower.mall.module.stats.mapper.StatsMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class StatsService {

    private static final int MAX_RANGE_DAYS = 366;

    private final StatsMapper statsMapper;
    private final MetricConfigService metricConfigService;

    public OverviewStatsVO overview(LocalDate start, LocalDate end) {
        DateRange range = resolveRange(start, end);
        BigDecimal averageRating = statsMapper.averageRating();
        return OverviewStatsVO.builder()
                .totalSales(scale(statsMapper.totalSales(range.startAt(), range.endBefore())))
                .todaySales(scale(statsMapper.todaySales()))
                .totalOrders(statsMapper.totalOrders(range.startAt(), range.endBefore()))
                .todayOrders(statsMapper.todayOrders())
                .pendingFulfillment(statsMapper.pendingFulfillment(range.startAt(), range.endBefore()))
                .lowStockProducts(statsMapper.lowStockProducts(metricConfigService.lowStockThreshold()))
                .overstockProducts(statsMapper.overstockProducts(metricConfigService.highStockThreshold()))
                .onSaleProducts(statsMapper.onSaleProducts())
                .customerCount(statsMapper.customerCount())
                .totalReviews(statsMapper.totalReviews())
                .averageRating(averageRating == null ? BigDecimal.ZERO
                        : averageRating.setScale(2, RoundingMode.HALF_UP))
                .build();
    }

    public List<SalesTrendVO> salesTrend(int days, LocalDate startDate, LocalDate endDate) {
        LocalDate start;
        LocalDate end;
        DateRange range;
        if (startDate == null && endDate == null) {
            int rangeDays = Math.min(Math.max(days, 1), 90);
            end = LocalDate.now();
            start = end.minusDays(rangeDays - 1L);
            range = new DateRange(start, end);
        } else {
            range = resolveRange(startDate, endDate);
            start = range.startDate();
            end = range.endDate();
        }
        Map<LocalDate, SalesTrendRow> rows = statsMapper.selectSalesTrend(range.startAt(), range.endBefore())
                .stream()
                .collect(Collectors.toMap(SalesTrendRow::getStatDate, Function.identity(),
                        (left, right) -> right, LinkedHashMap::new));
        List<SalesTrendVO> result = new ArrayList<>();
        for (LocalDate date = start; !date.isAfter(end); date = date.plusDays(1)) {
            SalesTrendRow row = rows.get(date);
            result.add(SalesTrendVO.builder()
                    .date(date)
                    .amount(row == null ? BigDecimal.ZERO : scale(row.getAmount()))
                    .orderCount(row == null ? 0 : row.getOrderCount())
                    .build());
        }
        return result;
    }

    public List<CategorySalesVO> categorySales(LocalDate start, LocalDate end) {
        DateRange range = resolveRange(start, end);
        return statsMapper.selectCategorySales(range.startAt(), range.endBefore()).stream()
                .map(row -> new CategorySalesVO(row.getCategory(), scale(row.getAmount()), row.getQuantity()))
                .toList();
    }

    public List<OrderStatusVO> orderStatusDistribution(LocalDate start, LocalDate end) {
        DateRange range = resolveRange(start, end);
        Map<String, Long> counts = statsMapper.selectOrderStatusCounts(range.startAt(), range.endBefore()).stream()
                .collect(Collectors.toMap(OrderStatusRow::getStatus, OrderStatusRow::getOrderCount,
                        Long::sum));
        return Arrays.stream(OrderStatus.values())
                .map(status -> OrderStatusVO.builder()
                        .status(status.name())
                        .statusLabel(status.getLabel())
                        .count(counts.getOrDefault(status.name(), 0L))
                        .build())
                .toList();
    }

    public List<TopProductVO> topProducts(LocalDate start, LocalDate end) {
        DateRange range = resolveRange(start, end);
        return statsMapper.selectTopProducts(range.startAt(), range.endBefore()).stream()
                .map(row -> TopProductVO.builder()
                        .productId(row.getProductId())
                        .productName(row.getProductName())
                        .quantity(row.getQuantity())
                        .amount(scale(row.getAmount()))
                        .build())
                .toList();
    }

    public long outOfStockProducts() {
        return statsMapper.outOfStockProducts();
    }

    public List<StaffCompletionVO> staffCompletions(LocalDate start, LocalDate end) {
        DateRange range = resolveRange(start, end);
        return statsMapper.selectStaffCompletions(range.startAt(), range.endBefore()).stream()
                .map(row -> StaffCompletionVO.builder()
                        .staffId(row.getStaffId())
                        .staffName(row.getStaffName())
                        .completedOrders(row.getCompletedOrders())
                        .selfSignedOrders(row.getSelfSignedOrders())
                        .adminSignedOrders(row.getAdminSignedOrders())
                        .build())
                .toList();
    }

    private DateRange resolveRange(LocalDate start, LocalDate end) {
        if (start == null && end == null) {
            return DateRange.ALL;
        }
        if (start == null) {
            start = end;
        }
        if (end == null) {
            end = start;
        }
        if (start.isAfter(end)) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "开始日期不能晚于结束日期");
        }
        if (ChronoUnit.DAYS.between(start, end) + 1 > MAX_RANGE_DAYS) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "日期范围不能超过 366 天");
        }
        return new DateRange(start, end);
    }

    private BigDecimal scale(BigDecimal value) {
        return (value == null ? BigDecimal.ZERO : value).setScale(2, RoundingMode.HALF_UP);
    }

    private record DateRange(LocalDate startDate, LocalDate endDate) {

        private static final DateRange ALL = new DateRange(null, null);

        private LocalDateTime startAt() {
            return startDate == null ? null : startDate.atStartOfDay();
        }

        private LocalDateTime endBefore() {
            return endDate == null ? null : endDate.plusDays(1).atStartOfDay();
        }
    }
}
