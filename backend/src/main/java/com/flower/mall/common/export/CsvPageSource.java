package com.flower.mall.common.export;

import com.flower.mall.common.api.PageResult;

@FunctionalInterface
public interface CsvPageSource<T> {

    PageResult<T> fetch(long page, long size);
}
