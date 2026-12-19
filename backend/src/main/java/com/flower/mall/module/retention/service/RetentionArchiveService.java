package com.flower.mall.module.retention.service;

import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.common.export.CsvFormat;
import com.flower.mall.common.util.PiiMasker;
import com.flower.mall.config.AppProperties;
import com.flower.mall.module.retention.RetentionTable;
import com.flower.mall.module.retention.dto.RetentionArchiveVO;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.io.UncheckedIOException;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.nio.file.FileAlreadyExistsException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.sql.ResultSetMetaData;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class RetentionArchiveService {

    private static final DateTimeFormatter FILE_TIME = DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss-SSS");
    private static final byte[] UTF8_BOM = {(byte) 0xEF, (byte) 0xBB, (byte) 0xBF};
    private static final int ARCHIVE_LIST_LIMIT = 200;

    private final JdbcTemplate jdbcTemplate;
    private final AppProperties properties;

    public long count(RetentionTable table, LocalDateTime before) {
        String sql = "SELECT COUNT(*) FROM " + table.getTableName()
                + " WHERE " + table.getTimeColumn() + " < ?" + filterClause(table);
        Long count = jdbcTemplate.queryForObject(sql, Long.class, Timestamp.valueOf(before));
        return count == null ? 0 : count;
    }

    @Transactional(rollbackFor = Exception.class)
    public ArchiveResult archiveAndDelete(RetentionTable table, LocalDateTime before, int limit) {
        int safeLimit = Math.max(1, limit);
        Path file = null;
        try {
            Path dir = archiveRoot().resolve(table.getArchiveName());
            Files.createDirectories(dir);
            file = createArchiveFile(dir, table);
            Path archiveFile = file;
            String sql = "SELECT * FROM " + table.getTableName()
                    + " WHERE " + table.getTimeColumn() + " < ?" + filterClause(table)
                    + " ORDER BY " + table.getTimeColumn() + ", id LIMIT ?";
            List<Long> ids = jdbcTemplate.query(
                    connection -> {
                        var statement = connection.prepareStatement(sql);
                        statement.setTimestamp(1, Timestamp.valueOf(before));
                        statement.setInt(2, safeLimit);
                        return statement;
                    },
                    resultSet -> {
                        List<Long> archivedIds = new ArrayList<>();
                        try (OutputStream output = Files.newOutputStream(archiveFile, StandardOpenOption.WRITE);
                             Writer writer = new OutputStreamWriter(output, StandardCharsets.UTF_8)) {
                            output.write(UTF8_BOM);
                            ResultSetMetaData metaData = resultSet.getMetaData();
                            int columnCount = metaData.getColumnCount();
                            Object[] headers = new Object[columnCount];
                            for (int i = 0; i < columnCount; i++) {
                                headers[i] = metaData.getColumnLabel(i + 1);
                            }
                            CsvFormat.writeRow(writer, headers);
                            while (resultSet.next()) {
                                archivedIds.add(resultSet.getLong("id"));
                                Object[] values = new Object[columnCount];
                                for (int i = 0; i < columnCount; i++) {
                                    Object value = resultSet.getObject(i + 1);
                                    if (value instanceof Timestamp timestamp) {
                                        value = timestamp.toLocalDateTime();
                                    } else {
                                        value = PiiMasker.maskColumnValue(
                                                metaData.getColumnLabel(i + 1), value);
                                    }
                                    values[i] = value;
                                }
                                CsvFormat.writeRow(writer, values);
                            }
                            writer.flush();
                        } catch (IOException exception) {
                            throw new UncheckedIOException(exception);
                        }
                        return archivedIds;
                    });
            if (ids.isEmpty()) {
                Files.deleteIfExists(file);
                return new ArchiveResult(0, 0, null);
            }
            int deleted = deleteByIds(table, ids);
            return new ArchiveResult(ids.size(), deleted, file.getFileName().toString());
        } catch (Exception exception) {
            if (file != null) {
                try {
                    Files.deleteIfExists(file);
                } catch (IOException cleanupException) {
                    log.warn("清理失败归档文件时出错: {}", file, cleanupException);
                }
            }
            log.error("归档并清理 {} 失败", table.getTableName(), exception);
            throw BusinessException.of(ErrorCode.RETENTION_ARCHIVE_FAILED,
                    "归档 " + table.getLabel() + " 失败，未删除任何数据");
        }
    }

    public List<RetentionArchiveVO> listArchives() {
        Path root = archiveRoot();
        if (!Files.isDirectory(root)) {
            return List.of();
        }
        List<RetentionArchiveVO> archives = new ArrayList<>();
        try (var tableDirectories = Files.list(root)) {
            tableDirectories.filter(Files::isDirectory).forEach(tableDir -> {
                RetentionTable table = RetentionTable.fromValue(tableDir.getFileName().toString());
                if (table == null) {
                    return;
                }
                try (var files = Files.list(tableDir)) {
                    files.filter(Files::isRegularFile)
                            .filter(path -> path.getFileName().toString().endsWith(".csv"))
                            .forEach(path -> archives.add(toArchiveVO(table, path)));
                } catch (IOException exception) {
                    log.warn("读取归档目录失败: {}", tableDir, exception);
                }
            });
        } catch (IOException exception) {
            log.warn("读取归档根目录失败: {}", root, exception);
            return List.of();
        }
        archives.sort(Comparator.comparing(RetentionArchiveVO::getModifiedAt,
                Comparator.nullsLast(Comparator.reverseOrder())));
        return archives.stream().limit(ARCHIVE_LIST_LIMIT).toList();
    }

    public Path resolveArchive(RetentionTable table, String fileName) {
        if (fileName == null || fileName.isBlank() || fileName.contains("/") || fileName.contains("\\")) {
            throw BusinessException.of(ErrorCode.NOT_FOUND, "归档文件不存在");
        }
        Path root = archiveRoot();
        Path directory = root.resolve(table.getArchiveName()).normalize();
        Path candidate = directory.resolve(fileName).normalize();
        if (!candidate.startsWith(directory) || !Files.isRegularFile(candidate)) {
            throw BusinessException.of(ErrorCode.NOT_FOUND, "归档文件不存在");
        }
        return candidate;
    }

    public String archiveDirectory() {
        return properties.getRetention().getArchiveDir();
    }

    private int deleteByIds(RetentionTable table, List<Long> ids) {
        if (table == RetentionTable.COUPON_DISTRIBUTION) {
            return deleteCouponDistributions(ids);
        }
        String sql = "DELETE FROM " + table.getTableName() + " WHERE id = ?";
        int batchSize = Math.max(1, properties.getRetention().getBatchSize());
        int deleted = 0;
        for (int start = 0; start < ids.size(); start += batchSize) {
            int end = Math.min(ids.size(), start + batchSize);
            int[][] results = jdbcTemplate.batchUpdate(sql, ids.subList(start, end), end - start,
                    (statement, id) -> statement.setLong(1, id));
            for (int[] batch : results) {
                for (int result : batch) {
                    deleted += Math.max(result, 0);
                }
            }
        }
        return deleted;
    }

    private int deleteCouponDistributions(List<Long> ids) {
        String deleteProductLinks = """
                DELETE FROM user_coupon_product
                WHERE user_coupon_id IN (
                    SELECT id FROM user_coupon
                    WHERE distribution_id = ? AND status = 'UNCLAIMED'
                )
                """;
        String deleteUnclaimedCoupons = """
                DELETE FROM user_coupon
                WHERE distribution_id = ? AND status = 'UNCLAIMED'
                """;
        String deleteRecipients = "DELETE FROM coupon_distribution_user WHERE distribution_id = ?";
        String deleteDistributions = "DELETE FROM coupon_distribution WHERE id = ?";
        int batchSize = Math.max(1, properties.getRetention().getBatchSize());
        int deleted = 0;
        for (int start = 0; start < ids.size(); start += batchSize) {
            int end = Math.min(ids.size(), start + batchSize);
            List<Long> batch = ids.subList(start, end);
            jdbcTemplate.batchUpdate(deleteProductLinks, batch, batch.size(),
                    (statement, id) -> statement.setLong(1, id));
            jdbcTemplate.batchUpdate(deleteUnclaimedCoupons, batch, batch.size(),
                    (statement, id) -> statement.setLong(1, id));
            jdbcTemplate.batchUpdate(deleteRecipients, batch, batch.size(),
                    (statement, id) -> statement.setLong(1, id));
            int[][] results = jdbcTemplate.batchUpdate(deleteDistributions, batch, batch.size(),
                    (statement, id) -> statement.setLong(1, id));
            for (int[] result : results) {
                for (int value : result) {
                    deleted += Math.max(value, 0);
                }
            }
        }
        return deleted;
    }

    private Path createArchiveFile(Path directory, RetentionTable table) throws IOException {
        String baseName = table.getArchiveName() + "-" + FILE_TIME.format(LocalDateTime.now());
        for (int index = 0; ; index++) {
            String suffix = index == 0 ? "" : "-" + index;
            Path candidate = directory.resolve(baseName + suffix + ".csv");
            try {
                return Files.createFile(candidate);
            } catch (FileAlreadyExistsException ignored) {
                // 同一毫秒内重复归档时追加序号重试。
            }
        }
    }

    private RetentionArchiveVO toArchiveVO(RetentionTable table, Path path) {
        long size = 0;
        LocalDateTime modifiedAt = null;
        try {
            size = Files.size(path);
            modifiedAt = LocalDateTime.ofInstant(Files.getLastModifiedTime(path).toInstant(),
                    ZoneId.systemDefault());
        } catch (IOException exception) {
            log.warn("读取归档文件属性失败: {}", path, exception);
        }
        return RetentionArchiveVO.builder()
                .table(table.name())
                .tableLabel(table.getLabel())
                .fileName(path.getFileName().toString())
                .sizeBytes(size)
                .modifiedAt(modifiedAt)
                .build();
    }

    private Path archiveRoot() {
        return Path.of(properties.getRetention().getArchiveDir()).toAbsolutePath().normalize();
    }

    private String filterClause(RetentionTable table) {
        String filter = table.getFilterSql();
        return filter == null || filter.isBlank() ? "" : " AND (" + filter + ")";
    }

    public record ArchiveResult(int archived, int deleted, String fileName) {
    }
}
