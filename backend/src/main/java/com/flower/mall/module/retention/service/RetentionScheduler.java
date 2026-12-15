package com.flower.mall.module.retention.service;

import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.scheduling.support.CronTrigger;
import org.springframework.stereotype.Component;

import java.util.TimeZone;
import java.util.concurrent.ScheduledFuture;

@Slf4j
@Component
@RequiredArgsConstructor
public class RetentionScheduler {

    private static final TimeZone SCHEDULE_ZONE = TimeZone.getTimeZone("Asia/Shanghai");

    private final RetentionService retentionService;
    private final RetentionSettingService settingService;
    private final TaskScheduler taskScheduler;

    private ScheduledFuture<?> future;

    @EventListener(ApplicationReadyEvent.class)
    public void start() {
        refresh();
    }

    public synchronized void refresh() {
        if (future != null) {
            future.cancel(false);
            future = null;
        }
        if (!settingService.runtimeAutoCleanupEnabled()
                || settingService.selectedAutoTables().isEmpty()) {
            return;
        }
        String schedule;
        try {
            schedule = settingService.schedule();
        } catch (Exception exception) {
            log.error("读取自动清理周期失败，本次不调度", exception);
            return;
        }
        try {
            CronTrigger trigger = new CronTrigger(schedule, SCHEDULE_ZONE);
            future = taskScheduler.schedule(retentionService::scheduledCleanup, trigger);
            log.info("自动清理已调度：{}（Asia/Shanghai）", schedule);
        } catch (Exception exception) {
            log.error("自动清理周期非法，无法调度：{}", schedule, exception);
        }
    }

    @PreDestroy
    public synchronized void stop() {
        if (future != null) {
            future.cancel(false);
            future = null;
        }
    }
}
