package com.flower.ai.service;

import com.flower.ai.client.SiliconFlowClient;
import com.flower.ai.db.CatalogRepository;
import com.flower.ai.qdrant.QdrantService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;

@Service
public class RetrievalService {

    private static final Logger log = LoggerFactory.getLogger(RetrievalService.class);

    private final CatalogRepository catalogRepository;
    private final SiliconFlowClient siliconFlowClient;
    private final QdrantService qdrantService;

    public RetrievalService(CatalogRepository catalogRepository,
                            SiliconFlowClient siliconFlowClient,
                            QdrantService qdrantService) {
        this.catalogRepository = catalogRepository;
        this.siliconFlowClient = siliconFlowClient;
        this.qdrantService = qdrantService;
    }

    public List<ProductHit> retrieveProducts(String query, int limit) {
        return retrieveProductsWithTrace(query, limit).hits();
    }

    public ProductRetrieval retrieveProductsWithTrace(String query, int limit) {
        int[] calls = new int[2];
        int safeLimit = Math.max(1, Math.min(limit, 20));
        List<CatalogRepository.ProductRow> rows = vectorProducts(query, safeLimit, calls);
        if (rows.isEmpty()) {
            rows = catalogRepository.searchProducts(query, safeLimit);
        }
        if (rows.isEmpty()) {
            rows = catalogRepository.onSaleProducts().stream().limit(safeLimit).toList();
        }
        List<CatalogRepository.ProductRow> reranked = rerank(query, rows, calls);
        List<ProductHit> hits = new ArrayList<>();
        for (int i = 0; i < reranked.size() && hits.size() < safeLimit; i++) {
            CatalogRepository.ProductRow row = reranked.get(i);
            hits.add(new ProductHit(row.id(), row.name(), row.category(), row.price(),
                    row.salesCount(), row.ratingAvg(), 1.0 - (i * 1.0 / Math.max(1, reranked.size())),
                    reason(row)));
        }
        return new ProductRetrieval(hits, calls[0], calls[1]);
    }

    public List<KnowledgeHit> retrieveKnowledge(String query, int limit) {
        return retrieveKnowledgeWithTrace(query, limit, "MALL").hits();
    }

    public List<KnowledgeHit> retrieveKnowledge(String query, int limit, String assistantScope) {
        return retrieveKnowledgeWithTrace(query, limit, assistantScope).hits();
    }

    public KnowledgeRetrieval retrieveKnowledgeWithTrace(String query, int limit, String assistantScope) {
        int[] calls = new int[1];
        int safeLimit = Math.max(1, Math.min(limit, 10));
        String scope = normalizeScope(assistantScope);
        List<CatalogRepository.KnowledgeRow> rows = vectorKnowledge(query, safeLimit, scope, calls);
        if (rows.isEmpty()) {
            rows = catalogRepository.searchKnowledge(query, safeLimit, scope);
        }
        if (rows.isEmpty()) {
            rows = catalogRepository.knowledgeDocuments(scope).stream().limit(safeLimit).toList();
        }
        List<KnowledgeHit> hits = new ArrayList<>();
        for (int i = 0; i < rows.size() && hits.size() < safeLimit; i++) {
            CatalogRepository.KnowledgeRow row = rows.get(i);
            hits.add(new KnowledgeHit(row.id(), row.title(), row.category(), row.content(), row.source()));
        }
        return new KnowledgeRetrieval(hits, calls[0]);
    }

    private List<CatalogRepository.ProductRow> vectorProducts(String query, int limit, int[] calls) {
        if (query == null || query.isBlank() || !siliconFlowClient.available()) {
            return List.of();
        }
        try {
            calls[0]++;
            List<Double> vector = siliconFlowClient.embedOne(query);
            if (vector.isEmpty()) {
                return List.of();
            }
            List<QdrantService.Point> points = qdrantService.searchProducts(vector, limit * 2);
            List<Long> ids = points.stream().map(QdrantService.Point::id).toList();
            Map<Long, CatalogRepository.ProductRow> byId = catalogRepository.productMap(ids);
            List<CatalogRepository.ProductRow> rows = new ArrayList<>();
            for (Long id : ids) {
                CatalogRepository.ProductRow row = byId.get(id);
                if (row != null) {
                    rows.add(row);
                }
            }
            return rows;
        } catch (Exception ex) {
            log.debug("Vector product retrieval failed: {}", ex.getMessage());
            return List.of();
        }
    }

    private List<CatalogRepository.KnowledgeRow> vectorKnowledge(String query, int limit,
                                                                  String assistantScope, int[] calls) {
        if (query == null || query.isBlank() || !siliconFlowClient.available()) {
            return List.of();
        }
        try {
            calls[0]++;
            List<Double> vector = siliconFlowClient.embedOne(query);
            if (vector.isEmpty()) {
                return List.of();
            }
            List<QdrantService.Point> points = qdrantService.searchKnowledge(vector, limit * 4);
            List<Long> ids = new ArrayList<>();
            LinkedHashSet<Long> seen = new LinkedHashSet<>();
            for (QdrantService.Point point : points) {
                long documentId = point.payload().path("documentId").asLong();
                if (documentId > 0 && seen.add(documentId)) {
                    ids.add(documentId);
                }
            }
            Map<Long, CatalogRepository.KnowledgeRow> byId = new LinkedHashMap<>();
            for (CatalogRepository.KnowledgeRow row
                    : catalogRepository.knowledgeByIds(ids, assistantScope)) {
                byId.put(row.id(), row);
            }
            List<CatalogRepository.KnowledgeRow> rows = new ArrayList<>();
            for (Long id : ids) {
                CatalogRepository.KnowledgeRow row = byId.get(id);
                if (row != null) {
                    rows.add(row);
                }
            }
            return rows;
        } catch (Exception ex) {
            log.debug("Vector knowledge retrieval failed: {}", ex.getMessage());
            return List.of();
        }
    }

    private static String normalizeScope(String assistantScope) {
        if (assistantScope == null || assistantScope.isBlank()) {
            return "MALL";
        }
        String scope = assistantScope.trim().toUpperCase();
        return switch (scope) {
            case "MALL", "FULFILLMENT", "MANAGEMENT" -> scope;
            default -> "MALL";
        };
    }

    private List<CatalogRepository.ProductRow> rerank(String query, List<CatalogRepository.ProductRow> rows,
                                                      int[] calls) {
        if (query == null || query.isBlank() || rows.size() <= 1 || !siliconFlowClient.rerankAvailable()) {
            return rows;
        }
        try {
            calls[1]++;
            List<String> documents = rows.stream().map(CatalogRepository.ProductRow::text).toList();
            List<SiliconFlowClient.RerankResult> results = siliconFlowClient.rerank(query, documents, rows.size());
            if (results.isEmpty()) {
                return rows;
            }
            List<CatalogRepository.ProductRow> ranked = new ArrayList<>();
            for (SiliconFlowClient.RerankResult result : results) {
                if (result.index() >= 0 && result.index() < rows.size()) {
                    ranked.add(rows.get(result.index()));
                }
            }
            for (CatalogRepository.ProductRow row : rows) {
                if (!ranked.contains(row)) {
                    ranked.add(row);
                }
            }
            return ranked;
        } catch (Exception ex) {
            log.debug("Rerank failed, keeping vector order: {}", ex.getMessage());
            return rows;
        }
    }

    private static String reason(CatalogRepository.ProductRow row) {
        if (row.salesCount() > 0 && row.ratingAvg() != null && row.ratingAvg().doubleValue() >= 4.5) {
            return "热销高分，适合送礼";
        }
        if (row.category() != null && !row.category().isBlank()) {
            return "符合「" + row.category() + "」偏好";
        }
        return "当季推荐";
    }

    public record ProductHit(long productId, String name, String category, java.math.BigDecimal price,
                             int salesCount, java.math.BigDecimal ratingAvg, double score, String reason) {
    }

    public record KnowledgeHit(long documentId, String title, String category, String content, String source) {
    }

    public record ProductRetrieval(List<ProductHit> hits, int embeddingCalls, int rerankCalls) {
    }

    public record KnowledgeRetrieval(List<KnowledgeHit> hits, int embeddingCalls) {
    }
}
