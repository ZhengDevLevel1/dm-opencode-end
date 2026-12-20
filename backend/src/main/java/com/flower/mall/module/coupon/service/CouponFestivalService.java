package com.flower.mall.module.coupon.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.module.coupon.dto.CouponFestivalSaveRequest;
import com.flower.mall.module.coupon.dto.CouponFestivalVO;
import com.flower.mall.module.coupon.entity.Coupon;
import com.flower.mall.module.coupon.entity.CouponFestival;
import com.flower.mall.module.coupon.mapper.CouponFestivalMapper;
import com.flower.mall.module.coupon.mapper.CouponMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.YearMonth;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;

@Service
@RequiredArgsConstructor
public class CouponFestivalService {

    private static final LocalTime END_OF_DAY = LocalTime.of(23, 59, 59);

    private final CouponFestivalMapper festivalMapper;
    private final CouponMapper couponMapper;

    public List<CouponFestivalVO> list() {
        return festivalMapper.selectList(Wrappers.<CouponFestival>lambdaQuery()
                        .orderByAsc(CouponFestival::getStartMonth)
                        .orderByAsc(CouponFestival::getStartDay)
                        .orderByAsc(CouponFestival::getId))
                .stream()
                .map(this::toVO)
                .toList();
    }

    @Transactional
    public CouponFestivalVO create(CouponFestivalSaveRequest request) {
        CouponFestival festival = new CouponFestival();
        applyRequest(festival, request);
        festivalMapper.insert(festival);
        return toVO(festivalMapper.selectById(festival.getId()));
    }

    @Transactional
    public CouponFestivalVO update(Long id, CouponFestivalSaveRequest request) {
        CouponFestival festival = getRequired(id);
        applyRequest(festival, request);
        festivalMapper.updateById(festival);
        return toVO(festivalMapper.selectById(id));
    }

    @Transactional
    public void delete(Long id) {
        getRequired(id);
        Long used = couponMapper.selectCount(Wrappers.<Coupon>lambdaQuery()
                .eq(Coupon::getFestivalId, id));
        if (used != null && used > 0) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "该节日已被优惠券使用，无法删除");
        }
        festivalMapper.deleteById(id);
    }

    public CouponFestival getRequired(Long id) {
        CouponFestival festival = festivalMapper.selectById(id);
        if (festival == null) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "节日不存在");
        }
        return festival;
    }

    public CouponFestival getOptional(Long id) {
        return id == null ? null : festivalMapper.selectById(id);
    }

    public List<CouponFestival> listByIds(Collection<Long> ids) {
        List<Long> validIds = ids.stream().filter(Objects::nonNull).distinct().toList();
        return validIds.isEmpty() ? List.of() : festivalMapper.selectBatchIds(validIds);
    }

    public Occurrence resolveOccurrence(CouponFestival festival, LocalDateTime now) {
        int baseYear = now.getYear();
        return java.util.stream.IntStream.rangeClosed(baseYear - 1, baseYear + 1)
                .mapToObj(year -> occurrence(festival, year))
                .filter(occurrence -> !occurrence.validTo().isBefore(now))
                .min(Comparator.comparing(Occurrence::validFrom))
                .orElseGet(() -> occurrence(festival, baseYear + 1));
    }

    private Occurrence occurrence(CouponFestival festival, int year) {
        LocalDate start = dateOf(year, festival.getStartMonth(), festival.getStartDay());
        LocalDate end = dateOf(year, festival.getEndMonth(), festival.getEndDay());
        if (!end.isAfter(start)) {
            end = end.plusYears(1);
        }
        return new Occurrence(start.atStartOfDay(), end.atTime(END_OF_DAY));
    }

    private LocalDate dateOf(int year, Integer month, Integer day) {
        try {
            return LocalDate.of(year, month, day);
        } catch (DateTimeException exception) {
            return YearMonth.of(year, month).atEndOfMonth();
        }
    }

    private CouponFestivalVO toVO(CouponFestival festival) {
        return CouponFestivalVO.builder()
                .id(festival.getId())
                .name(festival.getName())
                .startMonth(festival.getStartMonth())
                .startDay(festival.getStartDay())
                .endMonth(festival.getEndMonth())
                .endDay(festival.getEndDay())
                .dateRangeLabel(dateRangeLabel(festival))
                .createdAt(festival.getCreatedAt())
                .updatedAt(festival.getUpdatedAt())
                .build();
    }

    private String dateRangeLabel(CouponFestival festival) {
        if (Objects.equals(festival.getStartMonth(), festival.getEndMonth())) {
            return festival.getStartMonth() + "月" + festival.getStartDay() + "日 - "
                    + festival.getEndDay() + "日";
        }
        return festival.getStartMonth() + "月" + festival.getStartDay() + "日 - "
                + festival.getEndMonth() + "月" + festival.getEndDay() + "日";
    }

    private void applyRequest(CouponFestival festival, CouponFestivalSaveRequest request) {
        if (!StringUtils.hasText(request.getName())) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "节日名称不能为空");
        }
        validateMonthDay(request.getStartMonth(), request.getStartDay());
        validateMonthDay(request.getEndMonth(), request.getEndDay());
        festival.setName(request.getName().trim());
        festival.setStartMonth(request.getStartMonth());
        festival.setStartDay(request.getStartDay());
        festival.setEndMonth(request.getEndMonth());
        festival.setEndDay(request.getEndDay());
    }

    private void validateMonthDay(Integer month, Integer day) {
        if (month == null || day == null || month < 1 || month > 12 || day < 1 || day > 31) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "节日日期格式不合法");
        }
        if (day > YearMonth.of(2024, month).lengthOfMonth()) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "节日日期不存在");
        }
    }

    public record Occurrence(LocalDateTime validFrom, LocalDateTime validTo) {
    }
}
