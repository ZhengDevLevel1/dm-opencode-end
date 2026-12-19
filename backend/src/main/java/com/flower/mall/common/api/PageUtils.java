package com.flower.mall.common.api;

import com.baomidou.mybatisplus.extension.plugins.pagination.Page;

public final class PageUtils {

    public static final long MAX_SIZE = 100;

    private PageUtils() {
    }

    public static long normalizePage(long page) {
        return Math.max(page, 1);
    }

    public static long normalizeSize(long size) {
        return Math.min(Math.max(size, 1), MAX_SIZE);
    }

    public static <T> Page<T> of(long page, long size) {
        return new Page<>(normalizePage(page), normalizeSize(size));
    }
}
