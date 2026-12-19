package com.flower.mall.module.store.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.module.store.dto.StoreSaveRequest;
import com.flower.mall.module.store.dto.StoreVO;
import com.flower.mall.module.store.entity.Store;
import com.flower.mall.module.store.mapper.StoreMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class StoreService {

    private static final BigDecimal DEFAULT_DELIVERY_RADIUS_KM = new BigDecimal("20.00");

    private final StoreMapper storeMapper;

    public List<StoreVO> listEnabled() {
        return list(true);
    }

    public List<StoreVO> listAll() {
        return list(false);
    }

    public StoreVO detail(Long id) {
        return StoreVO.from(getRequired(id));
    }

    @Transactional
    public StoreVO create(StoreSaveRequest request) {
        Store store = new Store();
        apply(store, request, true);
        storeMapper.insert(store);
        return detail(store.getId());
    }

    @Transactional
    public StoreVO update(Long id, StoreSaveRequest request) {
        Store store = getRequired(id);
        apply(store, request, false);
        storeMapper.updateById(store);
        return detail(id);
    }

    @Transactional
    public void delete(Long id) {
        getRequired(id);
        storeMapper.deleteById(id);
    }

    public Store find(Long id) {
        return id == null ? null : storeMapper.selectById(id);
    }

    public Map<Long, String> namesByIds(Collection<Long> ids) {
        List<Long> storeIds = ids.stream()
                .filter(id -> id != null && id > 0)
                .distinct()
                .toList();
        if (storeIds.isEmpty()) {
            return Map.of();
        }
        return storeMapper.selectBatchIds(storeIds).stream()
                .collect(Collectors.toMap(Store::getId, Store::getName, (left, right) -> left));
    }

    public Store getRequired(Long id) {
        Store store = storeMapper.selectById(id);
        if (store == null) {
            throw BusinessException.of(ErrorCode.STORE_NOT_FOUND);
        }
        return store;
    }

    public Store getEnabledRequired(Long id) {
        Store store = getRequired(id);
        if (store.getEnabled() == null || store.getEnabled() != 1) {
            throw BusinessException.of(ErrorCode.STORE_DISABLED);
        }
        return store;
    }

    public Store resolveForOrder(Long storeId) {
        if (storeId != null) {
            return getEnabledRequired(storeId);
        }
        Store store = storeMapper.selectOne(Wrappers.<Store>lambdaQuery()
                .eq(Store::getEnabled, 1)
                .orderByAsc(Store::getSortOrder)
                .orderByAsc(Store::getId)
                .last("LIMIT 1"));
        if (store == null) {
            throw BusinessException.of(ErrorCode.STORE_UNAVAILABLE);
        }
        return store;
    }

    public String fullAddress(Store store) {
        return StoreVO.fullAddress(store);
    }

    private List<StoreVO> list(boolean enabledOnly) {
        return storeMapper.selectList(Wrappers.<Store>lambdaQuery()
                        .eq(enabledOnly, Store::getEnabled, 1)
                        .orderByAsc(Store::getSortOrder)
                        .orderByAsc(Store::getId))
                .stream().map(StoreVO::from).toList();
    }

    private void apply(Store store, StoreSaveRequest request, boolean creating) {
        store.setName(request.getName().trim());
        store.setPhone(trimToNull(request.getPhone()));
        store.setProvince(trimToNull(request.getProvince()));
        store.setCity(trimToNull(request.getCity()));
        store.setDistrict(trimToNull(request.getDistrict()));
        store.setDetailAddress(request.getDetailAddress().trim());
        store.setFormattedAddress(trimToNull(request.getFormattedAddress()));
        store.setLongitude(request.getLongitude());
        store.setLatitude(request.getLatitude());
        if (request.getDeliveryRadiusKm() != null) {
            store.setDeliveryRadiusKm(request.getDeliveryRadiusKm());
        } else if (creating) {
            store.setDeliveryRadiusKm(DEFAULT_DELIVERY_RADIUS_KM);
        }
        if (request.getEnabled() != null) {
            store.setEnabled(request.getEnabled());
        } else if (creating) {
            store.setEnabled(1);
        }
        if (request.getSortOrder() != null) {
            store.setSortOrder(request.getSortOrder());
        } else if (creating) {
            store.setSortOrder(nextStoreSortOrder());
        }
    }

    private int nextStoreSortOrder() {
        return storeMapper.selectList(null).stream()
                .mapToInt(store -> store.getSortOrder() == null ? 0 : store.getSortOrder())
                .max()
                .orElse(0) + 10;
    }

    private String trimToNull(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }
}
