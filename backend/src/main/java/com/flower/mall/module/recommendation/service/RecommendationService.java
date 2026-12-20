package com.flower.mall.module.recommendation.service;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.mall.common.api.PageResult;
import com.flower.mall.common.enums.ProductStatus;
import com.flower.mall.common.enums.SeasonSuitability;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.common.util.FestivalCalendar;
import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.config.AppProperties;
import com.flower.mall.module.product.entity.Product;
import com.flower.mall.module.product.mapper.ProductMapper;
import com.flower.mall.module.recommendation.dto.RecommendationEvaluationVO;
import com.flower.mall.module.recommendation.dto.RecommendationItemVO;
import com.flower.mall.module.recommendation.dto.RecommendationLogVO;
import com.flower.mall.module.recommendation.dto.RecommendationQuery;
import com.flower.mall.module.recommendation.dto.RecommendationResponse;
import com.flower.mall.module.recommendation.dto.RecommendationSceneWeightRequest;
import com.flower.mall.module.recommendation.dto.RecommendationSceneWeightVO;
import com.flower.mall.module.recommendation.dto.RecommendationSceneWeightsRequest;
import com.flower.mall.module.recommendation.dto.RecommendationStatsVO;
import com.flower.mall.module.recommendation.dto.RecommendationWeightRequest;
import com.flower.mall.module.recommendation.dto.RecommendationWeightsVO;
import com.flower.mall.module.recommendation.dto.TopRecommendedProductVO;
import com.flower.mall.module.recommendation.entity.RecommendationLog;
import com.flower.mall.module.recommendation.entity.RecommendationSceneWeight;
import com.flower.mall.module.recommendation.entity.RecommendationWeight;
import com.flower.mall.module.recommendation.mapper.RecommendationLogMapper;
import com.flower.mall.module.recommendation.mapper.RecommendationSceneWeightMapper;
import com.flower.mall.module.recommendation.mapper.RecommendationWeightMapper;
import com.flower.mall.module.recommendation.model.RecommendationCandidate;
import com.flower.mall.module.recommendation.model.RecommendationContext;
import com.flower.mall.module.recommendation.model.RecommendationLogLabels;
import com.flower.mall.module.recommendation.model.RecommendationMode;
import com.flower.mall.module.recommendation.model.RecommendationResult;
import com.flower.mall.module.recommendation.model.RecommendationScene;
import com.flower.mall.module.metric.service.MetricConfigService;
import com.flower.mall.module.recommendation.model.RecommendationWeights;
import com.flower.mall.module.recommendation.model.ScoredProduct;
import com.flower.mall.module.recommendation.model.UserBehaviorData;
import com.flower.mall.module.user.entity.User;
import com.flower.mall.module.user.mapper.UserMapper;
import com.flower.mall.security.AuthUser;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class RecommendationService {

    private static final String STRATEGY = "CONTENT_TFIDF_MULTI_FACTOR";
    private static final long WEIGHT_ID = 1L;

    private final ProductMapper productMapper;
    private final RecommendationCatalogCache catalogCache;
    private final UserBehaviorService userBehaviorService;
    private final RecommendationWeightMapper weightMapper;
    private final RecommendationSceneWeightMapper sceneWeightMapper;
    private final RecommendationLogMapper logMapper;
    private final UserMapper userMapper;
    private final RecommendationEngine engine;
    private final ObjectMapper objectMapper;
    private final AppProperties properties;
    private final MetricConfigService metricConfigService;

    public RecommendationResponse recommend(RecommendationQuery query) {
        AuthUser authUser = SecurityUtils.currentUserOrNull();
        UserBehaviorData behavior = authUser == null
                ? UserBehaviorData.empty()
                : userBehaviorService.load(authUser.getId());
        RecommendationScene scene = RecommendationScene.parse(query.getScene());
        if (scene.seedRequired() && query.getProductId() == null) {
            throw BusinessException.of(ErrorCode.RECOMMENDATION_SEED_REQUIRED);
        }
        RecommendationContext context = resolveContext(query, scene);
        List<Product> products = new ArrayList<>(catalogCache.onSaleProducts());
        ensureSeedProduct(products, context.seedProductId());
        List<RecommendationCandidate> candidates = products.stream()
                .map(this::toCandidate)
                .toList();
        RecommendationWeights weights = sceneWeights(scene);
        RecommendationResult result = engine.recommend(candidates, behavior, context,
                weights,
                properties.getRecommendation().getCandidateLimit(),
                Math.min(Math.max(query.getLimit(), 1), 50));

        RecommendationResponse response = RecommendationResponse.builder()
                .strategy(STRATEGY)
                .coldStart(result.coldStart())
                .season(result.context().season().name())
                .seasonLabel(result.context().season().getLabel())
                .festival(result.context().festival())
                .scene(result.context().sceneCode())
                .sceneLabel(result.context().scene().label())
                .seedProductId(result.context().seedProductId())
                .mode(result.mode().code())
                .generatedAt(result.context().generatedAt())
                .weights(RecommendationWeightsVO.from(result.weights()))
                .items(result.items().stream().map(this::toItemVO).toList())
                .build();
        saveLog(authUser == null ? null : authUser.getId(), result, result.items());
        return response;
    }

    private void ensureSeedProduct(List<Product> products, Long productId) {
        if (productId == null || products.stream().anyMatch(product -> Objects.equals(product.getId(), productId))) {
            return;
        }
        Product product = productMapper.selectById(productId);
        if (product == null) {
            throw BusinessException.of(ErrorCode.PRODUCT_NOT_FOUND);
        }
        if (!ProductStatus.ON_SALE.name().equals(product.getStatus())) {
            throw BusinessException.of(ErrorCode.PRODUCT_OFF_SHELF);
        }
        products.add(product);
    }

    public RecommendationResult rankCatalog(List<Product> products) {
        RecommendationContext context = RecommendationContext.of(currentSeason(),
                FestivalCalendar.detect(LocalDate.now()).orElse(null),
                RecommendationScene.CATALOG, null);
        RecommendationWeights weights = sceneWeights(RecommendationScene.CATALOG);
        if (products == null || products.isEmpty()) {
            return new RecommendationResult(context, weights, true,
                    RecommendationMode.CATALOG_POPULAR, List.of());
        }
        List<RecommendationCandidate> candidates = products.stream()
                .map(this::toCandidate)
                .toList();
        AuthUser authUser = SecurityUtils.currentUserOrNull();
        UserBehaviorData behavior = authUser == null
                ? UserBehaviorData.empty()
                : userBehaviorService.load(authUser.getId());
        int limit = Math.max(products.size(), 1);
        return engine.recommend(candidates, behavior, context, weights, limit, limit);
    }

    public void logCatalogExposure(RecommendationResult result, List<Long> productIds) {
        if (result == null || result.context().scene() != RecommendationScene.CATALOG
                || productIds == null || productIds.isEmpty()) {
            return;
        }
        Map<Long, ScoredProduct> byId = result.items().stream()
                .collect(Collectors.toMap(item -> item.product().getId(),
                        item -> item, (left, right) -> left));
        List<ScoredProduct> pageItems = productIds.stream()
                .map(byId::get)
                .filter(Objects::nonNull)
                .toList();
        if (pageItems.isEmpty()) {
            return;
        }
        AuthUser authUser = SecurityUtils.currentUserOrNull();
        saveLog(authUser == null ? null : authUser.getId(), result, pageItems);
    }

    public RecommendationWeightsVO getWeights() {
        RecommendationWeightsVO vo = RecommendationWeightsVO.from(getOrCreateWeights());
        vo.setUpdatedByName(resolveDisplayName(vo.getUpdatedBy()));
        return vo;
    }

    @Transactional
    public RecommendationWeightsVO updateWeights(RecommendationWeightRequest request) {
        BigDecimal contentWeight = request.getContentWeight().setScale(3, RoundingMode.HALF_UP);
        BigDecimal popularityWeight = request.getPopularityWeight().setScale(3, RoundingMode.HALF_UP);
        BigDecimal festivalWeight = request.getFestivalWeight().setScale(3, RoundingMode.HALF_UP);
        BigDecimal ratingWeight = request.getRatingWeight().setScale(3, RoundingMode.HALF_UP);
        BigDecimal roundedSum = contentWeight.add(popularityWeight).add(festivalWeight).add(ratingWeight);
        if (roundedSum.compareTo(BigDecimal.ONE) != 0
                || request.sum().subtract(BigDecimal.ONE).abs().compareTo(BigDecimal.valueOf(0.001)) > 0) {
            throw BusinessException.of(ErrorCode.WEIGHT_INVALID);
        }
        RecommendationWeight entity = getOrCreateWeights();
        entity.setContentWeight(contentWeight);
        entity.setPopularityWeight(popularityWeight);
        entity.setFestivalWeight(festivalWeight);
        entity.setRatingWeight(ratingWeight);
        entity.setUpdatedBy(SecurityUtils.currentUserId());
        entity.setUpdatedAt(null);
        weightMapper.updateById(entity);
        RecommendationWeightsVO vo = RecommendationWeightsVO.from(weightMapper.selectById(entity.getId()));
        vo.setUpdatedByName(resolveDisplayName(vo.getUpdatedBy()));
        return vo;
    }

    public List<RecommendationSceneWeightVO> getSceneWeights() {
        Map<String, RecommendationSceneWeight> entities = sceneWeightMapper.selectList(null).stream()
                .collect(Collectors.toMap(RecommendationSceneWeight::getScene, Function.identity(),
                        (left, right) -> left));
        Map<Long, User> users = loadUsersByIds(entities.values().stream()
                .map(RecommendationSceneWeight::getUpdatedBy)
                .toList());
        RecommendationWeights fallback = null;
        List<RecommendationSceneWeightVO> result = new ArrayList<>();
        for (RecommendationScene scene : RecommendationScene.values()) {
            RecommendationSceneWeight entity = entities.get(scene.code());
            RecommendationWeights weights;
            if (entity != null && Boolean.TRUE.equals(entity.getEnabled())) {
                weights = RecommendationWeights.from(entity);
            } else {
                if (fallback == null) {
                    fallback = RecommendationWeights.from(getOrCreateWeights());
                }
                weights = fallback;
            }
            result.add(toSceneWeightVO(scene, entity, weights, users));
        }
        return result;
    }

    @Transactional
    public List<RecommendationSceneWeightVO> updateSceneWeights(RecommendationSceneWeightsRequest request) {
        Set<String> seen = new LinkedHashSet<>();
        for (RecommendationSceneWeightRequest item : request.getScenes()) {
            RecommendationScene scene = RecommendationScene.fromCode(item.getScene());
            if (scene == null) {
                throw BusinessException.of(ErrorCode.BAD_REQUEST, "推荐场景不合法");
            }
            if (!seen.add(scene.code())) {
                throw BusinessException.of(ErrorCode.BAD_REQUEST, "推荐场景不能重复");
            }
            BigDecimal contentWeight = item.getContentWeight().setScale(3, RoundingMode.HALF_UP);
            BigDecimal popularityWeight = item.getPopularityWeight().setScale(3, RoundingMode.HALF_UP);
            BigDecimal festivalWeight = item.getFestivalWeight().setScale(3, RoundingMode.HALF_UP);
            BigDecimal ratingWeight = item.getRatingWeight().setScale(3, RoundingMode.HALF_UP);
            BigDecimal roundedSum = contentWeight.add(popularityWeight)
                    .add(festivalWeight).add(ratingWeight);
            if (roundedSum.compareTo(BigDecimal.ONE) != 0
                    || item.sum().subtract(BigDecimal.ONE).abs()
                    .compareTo(BigDecimal.valueOf(0.001)) > 0) {
                throw BusinessException.of(ErrorCode.WEIGHT_INVALID);
            }
            RecommendationSceneWeight entity = sceneWeightMapper.selectById(scene.code());
            boolean insert = entity == null;
            if (insert) {
                entity = new RecommendationSceneWeight();
                entity.setScene(scene.code());
            }
            entity.setContentWeight(contentWeight);
            entity.setPopularityWeight(popularityWeight);
            entity.setFestivalWeight(festivalWeight);
            entity.setRatingWeight(ratingWeight);
            entity.setEnabled(item.getEnabled() == null || item.getEnabled());
            entity.setUpdatedBy(SecurityUtils.currentUserId());
            entity.setUpdatedAt(null);
            if (insert) {
                sceneWeightMapper.insert(entity);
            } else {
                sceneWeightMapper.updateById(entity);
            }
        }
        return getSceneWeights();
    }

    public RecommendationWeights sceneWeights(RecommendationScene scene) {
        RecommendationScene policy = scene == null ? RecommendationScene.HOME : scene;
        RecommendationSceneWeight entity = sceneWeightMapper.selectById(policy.code());
        if (entity != null && Boolean.TRUE.equals(entity.getEnabled())) {
            return RecommendationWeights.from(entity);
        }
        return RecommendationWeights.from(getOrCreateWeights());
    }

    private RecommendationSceneWeightVO toSceneWeightVO(RecommendationScene scene,
                                                         RecommendationSceneWeight entity,
                                                         RecommendationWeights weights,
                                                         Map<Long, User> users) {
        User updater = entity == null || entity.getUpdatedBy() == null
                ? null : users.get(entity.getUpdatedBy());
        return RecommendationSceneWeightVO.builder()
                .scene(scene.code())
                .sceneLabel(scene.label())
                .contentWeight(BigDecimal.valueOf(weights.content()))
                .popularityWeight(BigDecimal.valueOf(weights.popularity()))
                .festivalWeight(BigDecimal.valueOf(weights.festival()))
                .ratingWeight(BigDecimal.valueOf(weights.rating()))
                .maxPerCategory(scene.maxPerCategory())
                .seedRequired(scene.seedRequired())
                .enabled(entity == null || Boolean.TRUE.equals(entity.getEnabled()))
                .updatedBy(entity == null ? null : entity.getUpdatedBy())
                .updatedByName(entity == null ? null : displayName(updater))
                .updatedAt(entity == null ? null : entity.getUpdatedAt())
                .build();
    }

    public PageResult<RecommendationLogVO> pageLogs(long page, long size, Long userId, String keyword,
                                                    String scene, LocalDateTime start, LocalDateTime end) {
        String search = StringUtils.hasText(keyword) ? keyword.trim() : null;
        String sceneFilter = StringUtils.hasText(scene) ? scene.trim() : null;
        String pattern = search == null ? null : "%" + search + "%";
        List<String> sceneMatches = RecommendationLogLabels.matchingScenes(search);
        List<String> seasonMatches = RecommendationLogLabels.matchingSeasons(search);
        IPage<RecommendationLog> logPage = logMapper.selectPage(
                com.flower.mall.common.api.PageUtils.of(page, size),
                Wrappers.<RecommendationLog>lambdaQuery()
                        .eq(userId != null, RecommendationLog::getUserId, userId)
                        .eq(sceneFilter != null, RecommendationLog::getScene, sceneFilter)
                        .and(pattern != null, wrapper -> {
                            wrapper.like(RecommendationLog::getScene, search)
                                    .or().like(RecommendationLog::getSeason, search)
                                    .or().like(RecommendationLog::getFestival, search)
                                    .or().apply("EXISTS (SELECT 1 FROM sys_user u "
                                                    + "WHERE u.id = recommendation_log.user_id "
                                                    + "AND (u.nickname LIKE {0} OR u.username LIKE {0}))",
                                            pattern);
                            if (!sceneMatches.isEmpty()) {
                                wrapper.or().in(RecommendationLog::getScene, sceneMatches);
                            }
                            if (!seasonMatches.isEmpty()) {
                                wrapper.or().in(RecommendationLog::getSeason, seasonMatches);
                            }
                        })
                        .ge(start != null, RecommendationLog::getCreatedAt, start)
                        .le(end != null, RecommendationLog::getCreatedAt, end)
                        .orderByDesc(RecommendationLog::getId));
        Map<Long, User> users = loadLogUsers(logPage.getRecords());
        return PageResult.of(logPage, log -> {
            RecommendationLogVO vo = RecommendationLogVO.from(log);
            User user = log.getUserId() == null ? null : users.get(log.getUserId());
            if (user != null) {
                vo.setUserNickname(StringUtils.hasText(user.getNickname())
                        ? user.getNickname()
                        : user.getUsername());
            }
            return vo;
        });
    }

    private Map<Long, User> loadLogUsers(List<RecommendationLog> logs) {
        return loadUsersByIds(logs.stream()
                .map(RecommendationLog::getUserId)
                .toList());
    }

    private Map<Long, User> loadUsersByIds(Collection<Long> userIds) {
        List<Long> ids = userIds.stream()
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        if (ids.isEmpty()) {
            return Map.of();
        }
        return userMapper.selectBatchIds(ids).stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));
    }

    public RecommendationStatsVO stats() {
        LocalDateTime start = LocalDateTime.now().minusDays(30);
        List<RecommendationLog> logs = logMapper.selectList(Wrappers.<RecommendationLog>lambdaQuery()
                .ge(RecommendationLog::getCreatedAt, start));
        Set<Long> users = logs.stream()
                .map(RecommendationLog::getUserId)
                .filter(userId -> userId != null)
                .collect(Collectors.toSet());
        Map<String, Integer> productFrequency = new LinkedHashMap<>();
        for (RecommendationLog recommendationLog : logs) {
            if (!StringUtils.hasText(recommendationLog.getProductIds())) {
                continue;
            }
            for (String productId : recommendationLog.getProductIds().split(",")) {
                if (StringUtils.hasText(productId)) {
                    productFrequency.merge(productId.trim(), 1, Integer::sum);
                }
            }
        }
        Set<String> onSaleProductIds = productMapper.selectList(Wrappers.<Product>lambdaQuery()
                .select(Product::getId)
                .eq(Product::getStatus, ProductStatus.ON_SALE.name()))
                .stream()
                .map(product -> String.valueOf(product.getId()))
                .collect(Collectors.toSet());
        long onSaleCount = onSaleProductIds.size();
        long recommendedOnSaleCount = productFrequency.keySet().stream()
                .filter(onSaleProductIds::contains)
                .count();
        double coverage = onSaleCount == 0 ? 0 : round4(recommendedOnSaleCount * 1.0 / onSaleCount);
        List<TopRecommendedProductVO> topProducts = productFrequency.entrySet().stream()
                .sorted(Map.Entry.<String, Integer>comparingByValue().reversed())
                .limit(5)
                .map(entry -> TopRecommendedProductVO.builder()
                        .productId(entry.getKey())
                        .recommendationCount(entry.getValue())
                        .build())
                .toList();
        return RecommendationStatsVO.builder()
                .totalRequests(logs.size())
                .distinctUsers(users.size())
                .distinctRecommendedProducts(productFrequency.size())
                .onSaleProducts(onSaleCount)
                .coverage(coverage)
                .topRecommendedProductIds(topProducts.stream()
                        .map(TopRecommendedProductVO::getProductId)
                        .toList())
                .topRecommendedProducts(topProducts)
                .build();
    }

    public RecommendationEvaluationVO evaluateScenes() {
        List<RecommendationCandidate> products = catalogCache.onSaleProducts().stream()
                .map(this::toCandidate)
                .toList();
        RecommendationEngine.PreparedDocuments documents =
                engine.prepareDocuments(products, UserBehaviorData.empty());
        int candidateLimit = properties.getRecommendation().getCandidateLimit();
        List<PersonaDefinition> personas = buildPersonas(products);

        List<RecommendationEvaluationVO.SceneResult> scenes = new ArrayList<>();
        for (RecommendationScene scene : RecommendationScene.values()) {
            scenes.add(evaluateScene(scene, products, documents, personas, candidateLimit));
        }
        return RecommendationEvaluationVO.builder()
                .generatedAt(LocalDateTime.now())
                .totalProducts(products.size())
                .scenes(scenes)
                .build();
    }

    private List<PersonaDefinition> buildPersonas(List<RecommendationCandidate> products) {
        return List.of(
                new PersonaDefinition("新用户冷启动",
                        "无历史行为，按当前节日与季节降级推荐",
                        UserBehaviorData.empty(),
                        SeasonSuitability.SPRING,
                        "母亲节",
                        product -> product.getFestivalTags().contains("母亲节")
                                || product.getCategory().contains("康乃馨")),
                new PersonaDefinition("玫瑰高频买家",
                        "近30天多次购买玫瑰，偏好情人节与生日场景",
                        roseBuyerBehavior(products),
                        SeasonSuitability.SPRING,
                        "情人节",
                        product -> product.getCategory().contains("玫瑰")
                                || product.getFestivalTags().contains("情人节")),
                new PersonaDefinition("节日礼品偏好用户",
                        "收藏康乃馨与百合，历史评分较高",
                        festivalGiftBehavior(products),
                        SeasonSuitability.SPRING,
                        "母亲节",
                        product -> product.getFestivalTags().contains("母亲节")
                                || product.getFestivalTags().contains("教师节")
                                || product.getCategory().contains("康乃馨")
                                || product.getCategory().contains("百合")),
                new PersonaDefinition("价格敏感型用户",
                        "偏好150元以内的高性价比花礼，关注日常与办公场景",
                        budgetBuyerBehavior(products),
                        SeasonSuitability.SUMMER,
                        null,
                        product -> product.getPrice().compareTo(BigDecimal.valueOf(150)) <= 0),
                new PersonaDefinition("夏季时令偏好用户",
                        "偏好夏季与四季通用花材，重视应季新鲜度",
                        seasonalBuyerBehavior(products),
                        SeasonSuitability.SUMMER,
                        null,
                        product -> product.getSeason() == SeasonSuitability.SUMMER
                                || product.getSeason() == SeasonSuitability.ALL));
    }

    private RecommendationEvaluationVO.SceneResult evaluateScene(
            RecommendationScene scene,
            List<RecommendationCandidate> products,
            RecommendationEngine.PreparedDocuments documents,
            List<PersonaDefinition> personas,
            int candidateLimit) {
        RecommendationWeights weights = sceneWeights(scene);
        List<RecommendationEvaluationVO.PersonaResult> personaResults = new ArrayList<>();
        Set<Long> recommendedIds = new LinkedHashSet<>();
        for (PersonaDefinition persona : personas) {
            Long seedProductId = scene.seedRequired() ? selectSeedProductId(products, persona) : null;
            RecommendationContext context = RecommendationContext.of(
                    persona.season(), persona.festival(), scene, seedProductId);
            RecommendationResult result = engine.recommendWithDocuments(documents, products, persona.behavior(),
                    context, weights, candidateLimit, 10);
            List<ScoredProduct> items = result.items();
            int itemCount = items.size();
            List<RecommendationEvaluationVO.RecommendedProduct> recommendedProducts = items.stream()
                    .map(item -> RecommendationEvaluationVO.RecommendedProduct.builder()
                            .id(item.product().getId())
                            .name(item.product().getName())
                            .relevant(persona.relevance().test(item.product()))
                            .build())
                    .sorted(Comparator.comparing(
                            RecommendationEvaluationVO.RecommendedProduct::isRelevant).reversed())
                    .toList();
            int relevantCount = (int) recommendedProducts.stream()
                    .filter(RecommendationEvaluationVO.RecommendedProduct::isRelevant)
                    .count();
            int relevantCatalogCount = (int) products.stream()
                    .filter(persona.relevance())
                    .count();
            double hitRate = relevantCount > 0 ? 1.0 : 0.0;
            double precisionAt10 = itemCount == 0 ? 0 : round4(relevantCount * 1.0 / itemCount);
            double recallAt10 = relevantCatalogCount == 0 ? 0
                    : round4(relevantCount * 1.0 / relevantCatalogCount);
            items.stream()
                    .map(item -> item.product().getId())
                    .forEach(recommendedIds::add);
            personaResults.add(RecommendationEvaluationVO.PersonaResult.builder()
                    .name(persona.name())
                    .description(persona.description())
                    .coldStart(result.coldStart())
                    .cases(1)
                    .itemCount(itemCount)
                    .relevantCount(relevantCount)
                    .hitRate(hitRate)
                    .precisionAt10(precisionAt10)
                    .recallAt10(recallAt10)
                    .seedProductId(seedProductId)
                    .sampleReason(items.isEmpty() ? null : items.get(0).reason())
                    .recommendedProducts(recommendedProducts)
                    .build());
        }
        double hitRate = round4(personaResults.stream()
                .mapToDouble(RecommendationEvaluationVO.PersonaResult::getHitRate)
                .average().orElse(0));
        double precisionAt10 = round4(personaResults.stream()
                .mapToDouble(RecommendationEvaluationVO.PersonaResult::getPrecisionAt10)
                .average().orElse(0));
        double recallAt10 = round4(personaResults.stream()
                .mapToDouble(RecommendationEvaluationVO.PersonaResult::getRecallAt10)
                .average().orElse(0));
        double coverage = products.isEmpty() ? 0 : round4(recommendedIds.size() * 1.0 / products.size());
        return RecommendationEvaluationVO.SceneResult.builder()
                .scene(scene.code())
                .sceneLabel(scene.label())
                .maxPerCategory(scene.maxPerCategory())
                .seedRequired(scene.seedRequired())
                .cases(personaResults.stream()
                        .mapToInt(RecommendationEvaluationVO.PersonaResult::getCases)
                        .sum())
                .hitRate(hitRate)
                .precisionAt10(precisionAt10)
                .recallAt10(recallAt10)
                .coverage(coverage)
                .weights(RecommendationWeightsVO.from(weights))
                .personas(personaResults)
                .build();
    }

    private Long selectSeedProductId(List<RecommendationCandidate> products, PersonaDefinition persona) {
        if (products.isEmpty()) {
            return null;
        }
        return products.stream()
                .filter(persona.relevance())
                .map(RecommendationCandidate::getId)
                .findFirst()
                .orElse(products.get(0).getId());
    }

    private UserBehaviorData roseBuyerBehavior(List<RecommendationCandidate> products) {
        List<RecommendationCandidate> roses = products.stream()
                .filter(product -> product.getCategory().contains("玫瑰"))
                .limit(3)
                .toList();
        if (roses.isEmpty()) {
            return UserBehaviorData.empty();
        }
        List<UserBehaviorData.PurchasedProduct> purchases = roses.stream()
                .map(product -> new UserBehaviorData.PurchasedProduct(product, 3))
                .toList();
        List<UserBehaviorData.ReviewedProduct> reviews = roses.stream()
                .limit(1)
                .map(product -> new UserBehaviorData.ReviewedProduct(product, 5))
                .toList();
        return behavior(purchases, List.of(roses.get(0)), reviews, 5, 4.8);
    }

    private UserBehaviorData festivalGiftBehavior(List<RecommendationCandidate> products) {
        List<RecommendationCandidate> gifts = products.stream()
                .filter(product -> product.getFestivalTags().contains("母亲节")
                        || product.getFestivalTags().contains("教师节")
                        || product.getCategory().contains("康乃馨")
                        || product.getCategory().contains("百合"))
                .limit(4)
                .toList();
        if (gifts.isEmpty()) {
            return UserBehaviorData.empty();
        }
        List<RecommendationCandidate> favorites = gifts.stream().limit(3).toList();
        List<UserBehaviorData.ReviewedProduct> reviews = gifts.stream()
                .limit(2)
                .map(product -> new UserBehaviorData.ReviewedProduct(product, 5))
                .toList();
        return behavior(List.of(), favorites, reviews, 2, 5.0);
    }

    private UserBehaviorData budgetBuyerBehavior(List<RecommendationCandidate> products) {
        List<RecommendationCandidate> affordable = products.stream()
                .filter(product -> product.getPrice().compareTo(BigDecimal.valueOf(150)) <= 0)
                .limit(4)
                .toList();
        if (affordable.isEmpty()) {
            return UserBehaviorData.empty();
        }
        List<UserBehaviorData.PurchasedProduct> purchases = affordable.stream()
                .limit(3)
                .map(product -> new UserBehaviorData.PurchasedProduct(product, 2))
                .toList();
        List<UserBehaviorData.ReviewedProduct> reviews = affordable.stream()
                .limit(1)
                .map(product -> new UserBehaviorData.ReviewedProduct(product, 4))
                .toList();
        return behavior(purchases, affordable.stream().limit(2).toList(), reviews, 4, 4.3);
    }

    private UserBehaviorData seasonalBuyerBehavior(List<RecommendationCandidate> products) {
        List<RecommendationCandidate> seasonal = products.stream()
                .filter(product -> product.getSeason() == SeasonSuitability.SUMMER
                        || product.getSeason() == SeasonSuitability.ALL)
                .limit(4)
                .toList();
        if (seasonal.isEmpty()) {
            return UserBehaviorData.empty();
        }
        List<UserBehaviorData.PurchasedProduct> purchases = seasonal.stream()
                .limit(3)
                .map(product -> new UserBehaviorData.PurchasedProduct(product, 2))
                .toList();
        List<UserBehaviorData.ReviewedProduct> reviews = seasonal.stream()
                .limit(1)
                .map(product -> new UserBehaviorData.ReviewedProduct(product, 5))
                .toList();
        return behavior(purchases, seasonal.stream().limit(2).toList(), reviews, 6, 4.7);
    }

    private UserBehaviorData behavior(List<UserBehaviorData.PurchasedProduct> purchases,
                                      List<RecommendationCandidate> favorites,
                                      List<UserBehaviorData.ReviewedProduct> reviews,
                                      int purchaseFrequency, double averageRating) {
        Map<String, Double> categoryDistribution = new LinkedHashMap<>();
        for (UserBehaviorData.PurchasedProduct purchase : purchases) {
            String category = purchase.product().getCategory();
            if (StringUtils.hasText(category)) {
                categoryDistribution.merge(category, (double) purchase.quantity(), Double::sum);
            }
        }
        double total = categoryDistribution.values().stream().mapToDouble(Double::doubleValue).sum();
        if (total > 0) {
            categoryDistribution.replaceAll((category, count) -> round4(count / total));
        }
        Set<String> favoriteTags = new LinkedHashSet<>();
        for (RecommendationCandidate favorite : favorites) {
            if (StringUtils.hasText(favorite.getCategory())) {
                favoriteTags.add("cat:" + favorite.getCategory());
            }
            favorite.getOccasionTags().forEach(tag -> favoriteTags.add("occ:" + tag));
            favorite.getFestivalTags().forEach(tag -> favoriteTags.add("fest:" + tag));
        }
        return UserBehaviorData.builder()
                .purchases(purchases)
                .favorites(favorites)
                .reviews(reviews)
                .categoryDistribution(categoryDistribution)
                .favoriteTags(new ArrayList<>(favoriteTags))
                .purchaseFrequency(purchaseFrequency)
                .averageRating(averageRating)
                .build();
    }

    private RecommendationContext resolveContext(RecommendationQuery query, RecommendationScene scene) {
        SeasonSuitability season = currentSeason();
        if (StringUtils.hasText(query.getSeason())) {
            try {
                season = SeasonSuitability.valueOf(query.getSeason().toUpperCase(Locale.ROOT));
            } catch (IllegalArgumentException exception) {
                throw BusinessException.of(ErrorCode.BAD_REQUEST, "季节参数不合法");
            }
        }
        String festival = StringUtils.hasText(query.getFestival())
                ? query.getFestival().trim()
                : FestivalCalendar.detect(LocalDate.now()).orElse(null);
        return RecommendationContext.of(season, festival, scene, query.getProductId());
    }

    private SeasonSuitability currentSeason() {
        return SeasonSuitability.ofMonth(LocalDate.now().getMonthValue());
    }

    private RecommendationCandidate toCandidate(Product product) {
        return RecommendationCandidate.from(product, metricConfigService.priceBand(product.getPrice()));
    }

    private RecommendationItemVO toItemVO(ScoredProduct scored) {
        RecommendationCandidate product = scored.product();
        return RecommendationItemVO.builder()
                .productId(product.getId())
                .name(product.getName())
                .imageUrl(product.getImageUrl())
                .category(product.getCategory())
                .price(product.getPrice())
                .originalPrice(product.getOriginalPrice())
                .priceBand(product.priceBand())
                .occasionTags(product.getOccasionTags())
                .festivalTags(product.getFestivalTags())
                .seasonLabel(product.getSeason() == null ? null : product.getSeason().getLabel())
                .salesCount(product.getSalesCount())
                .ratingAvg(product.getRatingAvg())
                .ratingCount(product.getRatingCount())
                .score(scored.finalScore())
                .contentSimilarity(scored.contentSimilarity())
                .popularityScore(scored.popularityScore())
                .festivalSeasonScore(scored.festivalSeasonScore())
                .ratingScore(scored.ratingScore())
                .reason(scored.reason())
                .matchedTags(scored.matchedTags())
                .build();
    }

    private void saveLog(Long userId, RecommendationResult result, List<ScoredProduct> items) {
        try {
            if (items == null || items.isEmpty()) {
                return;
            }
            RecommendationLog logEntity = new RecommendationLog();
            logEntity.setUserId(userId);
            logEntity.setScene(result.context().sceneCode());
            logEntity.setFestival(result.context().festival());
            logEntity.setSeason(result.context().season().name());
            logEntity.setColdStart(result.coldStart() ? 1 : 0);
            logEntity.setWeightsJson(objectMapper.writeValueAsString(
                    RecommendationWeightsVO.from(result.weights())));
            logEntity.setProductIds(items.stream()
                    .map(item -> String.valueOf(item.product().getId()))
                    .collect(Collectors.joining(",")));
            List<Map<String, Object>> detail = items.stream().map(item -> {
                Map<String, Object> map = new LinkedHashMap<>();
                map.put("productId", item.product().getId());
                map.put("score", item.finalScore());
                map.put("content", item.contentSimilarity());
                map.put("popularity", item.popularityScore());
                map.put("festivalSeason", item.festivalSeasonScore());
                map.put("rating", item.ratingScore());
                map.put("mode", result.mode().code());
                if (result.context().seedProductId() != null) {
                    map.put("seedProductId", result.context().seedProductId());
                }
                map.put("reason", item.reason());
                return map;
            }).toList();
            logEntity.setDetailJson(objectMapper.writeValueAsString(detail));
            logMapper.insert(logEntity);
        } catch (Exception exception) {
            log.warn("推荐日志写入失败: {}", exception.getMessage());
        }
    }

    private String resolveDisplayName(Long userId) {
        if (userId == null) {
            return null;
        }
        return displayName(userMapper.selectById(userId));
    }

    private String displayName(User user) {
        if (user == null) {
            return null;
        }
        return StringUtils.hasText(user.getNickname()) ? user.getNickname() : user.getUsername();
    }

    private RecommendationWeight getOrCreateWeights() {
        RecommendationWeight weight = weightMapper.selectById(WEIGHT_ID);
        if (weight != null) {
            return weight;
        }
        RecommendationWeight created = new RecommendationWeight();
        created.setId(WEIGHT_ID);
        created.setContentWeight(BigDecimal.valueOf(0.400));
        created.setPopularityWeight(BigDecimal.valueOf(0.200));
        created.setFestivalWeight(BigDecimal.valueOf(0.250));
        created.setRatingWeight(BigDecimal.valueOf(0.150));
        try {
            weightMapper.insert(created);
            return weightMapper.selectById(WEIGHT_ID);
        } catch (DuplicateKeyException exception) {
            return weightMapper.selectById(WEIGHT_ID);
        }
    }

    private double round4(double value) {
        return Math.round(value * 10000.0) / 10000.0;
    }

    private record PersonaDefinition(String name, String description, UserBehaviorData behavior,
                                     SeasonSuitability season, String festival,
                                     Predicate<RecommendationCandidate> relevance) {
    }
}
