package com.flower.mall.module.log.service;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.flower.mall.common.util.PiiMasker;
import com.flower.mall.module.log.entity.OperationLog;
import com.flower.mall.module.log.mapper.OperationLogMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;

@Slf4j
@Service
@RequiredArgsConstructor
public class OperationLogService {

    private final OperationLogMapper operationLogMapper;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(OperationLog operationLog) {
        try {
            wash(operationLog);
            operationLogMapper.insert(operationLog);
        } catch (Exception exception) {
            log.warn("操作日志写入失败: {}", exception.getMessage());
        }
    }

    public IPage<OperationLog> page(long page, long size, String module, String username,
                                    LocalDateTime start, LocalDateTime end) {
        IPage<OperationLog> result = operationLogMapper.selectPage(
                com.flower.mall.common.api.PageUtils.of(page, size),
                Wrappers.<OperationLog>lambdaQuery()
                        .eq(StringUtils.hasText(module), OperationLog::getModule, module)
                        .like(StringUtils.hasText(username), OperationLog::getUsername, username)
                        .ge(start != null, OperationLog::getCreatedAt, start)
                        .le(end != null, OperationLog::getCreatedAt, end)
                        .orderByDesc(OperationLog::getId));
        result.getRecords().forEach(this::wash);
        return result;
    }

    public IPage<OperationLog> pageByRequestUriSuffix(long page, long size, String module,
                                                      String requestUriSuffix) {
        IPage<OperationLog> result = operationLogMapper.selectPage(
                com.flower.mall.common.api.PageUtils.of(page, size),
                Wrappers.<OperationLog>lambdaQuery()
                        .eq(OperationLog::getModule, module)
                        .likeLeft(StringUtils.hasText(requestUriSuffix),
                                OperationLog::getRequestUri, requestUriSuffix)
                        .orderByDesc(OperationLog::getId));
        result.getRecords().forEach(this::wash);
        return result;
    }

    private void wash(OperationLog operationLog) {
        operationLog.setRequestParams(PiiMasker.maskStructured(operationLog.getRequestParams()));
        operationLog.setErrorMessage(PiiMasker.maskText(operationLog.getErrorMessage()));
    }
}
