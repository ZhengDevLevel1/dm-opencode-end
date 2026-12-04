package com.flower.mall.module.order.service;

import com.flower.mall.module.order.dto.OrderSettingRequest;
import com.flower.mall.module.order.dto.OrderSettingVO;
import com.flower.mall.module.order.entity.OrderSetting;
import com.flower.mall.module.order.mapper.OrderSettingMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class OrderSettingService {

    private static final int CONFIG_ID = 1;
    private static final int DEFAULT_PAYMENT_TIMEOUT_MINUTES = 30;

    private final OrderSettingMapper settingMapper;

    public OrderSettingVO get() {
        return OrderSettingVO.from(load());
    }

    public int paymentTimeoutMinutes() {
        return load().getPaymentTimeoutMinutes();
    }

    @Transactional
    public OrderSettingVO update(OrderSettingRequest request) {
        getOrCreate();
        OrderSetting patch = new OrderSetting();
        patch.setId(CONFIG_ID);
        patch.setPaymentTimeoutMinutes(request.getPaymentTimeoutMinutes());
        settingMapper.updateById(patch);
        return get();
    }

    private OrderSetting load() {
        return getOrCreate();
    }

    private OrderSetting getOrCreate() {
        OrderSetting setting = settingMapper.selectById(CONFIG_ID);
        if (setting != null) {
            return setting;
        }
        setting = new OrderSetting();
        setting.setId(CONFIG_ID);
        setting.setPaymentTimeoutMinutes(DEFAULT_PAYMENT_TIMEOUT_MINUTES);
        try {
            settingMapper.insert(setting);
        } catch (DuplicateKeyException ignored) {
            return settingMapper.selectById(CONFIG_ID);
        }
        return setting;
    }
}
