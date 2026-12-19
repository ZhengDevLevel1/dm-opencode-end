package com.flower.mall.common.export;

import com.flower.mall.common.api.PageResult;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.config.AppProperties;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.function.Function;

@Slf4j
@Service
@RequiredArgsConstructor
public class CsvExportService {

    private static final DateTimeFormatter FILE_TIME = DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss");
    private static final byte[] UTF8_BOM = {(byte) 0xEF, (byte) 0xBB, (byte) 0xBF};

    private final AppProperties properties;

    public <T> void export(HttpServletResponse response, String baseName, List<String> headers,
                           CsvPageSource<T> source, Function<T, Object[]> rowMapper) {
        int maxRows = Math.max(1, properties.getExport().getMaxRows());
        long pageSize = Math.max(1, properties.getExport().getBatchSize());
        PageResult<T> first = source.fetch(1, pageSize);
        if (first.getSize() > 0) {
            pageSize = first.getSize();
        }
        if (first.getTotal() > maxRows) {
            throw BusinessException.of(ErrorCode.EXPORT_TOO_LARGE,
                    "导出数据共 " + first.getTotal() + " 条，超过上限 " + maxRows + " 条，请缩小筛选范围");
        }

        String fileName = baseName + "-" + FILE_TIME.format(LocalDateTime.now()) + ".csv";
        response.setStatus(HttpServletResponse.SC_OK);
        response.setContentType("text/csv;charset=UTF-8");
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setHeader(HttpHeaders.CONTENT_DISPOSITION,
                "attachment; filename=\"" + fileName + "\"");
        try (OutputStream output = response.getOutputStream()) {
            output.write(UTF8_BOM);
            Writer writer = new OutputStreamWriter(output, StandardCharsets.UTF_8);
            CsvFormat.writeRow(writer, headers.toArray());
            writeRecords(writer, first.getRecords(), rowMapper);
            long pages = first.getPages();
            for (long page = 2; page <= pages; page++) {
                PageResult<T> result = source.fetch(page, pageSize);
                writeRecords(writer, result.getRecords(), rowMapper);
            }
            writer.flush();
        } catch (IOException exception) {
            log.error("CSV 导出失败: {}", baseName, exception);
            throw BusinessException.of(ErrorCode.EXPORT_FAILED);
        }
    }

    private <T> void writeRecords(Writer writer, List<T> records,
                                  Function<T, Object[]> rowMapper) throws IOException {
        if (records == null) {
            return;
        }
        for (T record : records) {
            CsvFormat.writeRow(writer, rowMapper.apply(record));
        }
    }
}
