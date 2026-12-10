package com.flower.ai.service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class FactGuard {

    private static final Pattern MONEY_PATTERN = Pattern.compile(
            "(?:[¥￥]\\s*(\\d{1,9}(?:\\.\\d{1,2})?))|(?:(\\d{1,9}(?:\\.\\d{1,2})?)\\s*(?:元|块钱|块))");
    private static final Pattern CONTEXT_PRICE_PATTERN = Pattern.compile(
            "(?:售价|价格|标价|价位|定价|预算|低至|仅需|只要|到手价|活动价|原价|现价|优惠价)"
                    + "\\s*(?:为|是|：|:)?\\s*[¥￥]?\\s*(\\d{1,9}(?:\\.\\d{1,2})?)");
    private static final Pattern NUMBER_PATTERN = Pattern.compile("\\d{1,9}(?:\\.\\d{1,2})?");
    private static final BigDecimal TOLERANCE = new BigDecimal("0.01");

    private FactGuard() {
    }

    public static String mallPriceNote(String answer,
                                       String userMessage,
                                       List<String> userHistory,
                                       List<RetrievalService.ProductHit> products) {
        if (answer == null || answer.isBlank()) {
            return null;
        }
        List<BigDecimal> allowed = new ArrayList<>();
        if (products != null) {
            for (RetrievalService.ProductHit product : products) {
                if (product != null && product.price() != null) {
                    allowed.add(product.price());
                }
            }
        }
        allowed.addAll(extractNumbers(userMessage));
        if (userHistory != null) {
            for (String line : userHistory) {
                allowed.addAll(extractNumbers(line));
            }
        }
        if (!hasSuspiciousMoney(answer, allowed)) {
            return null;
        }
        if (answer.contains("以商品卡片") || answer.contains("商品详情页为准")) {
            return null;
        }
        StringBuilder note = new StringBuilder("（提示：以上价格信息仅供参考，实际价格请以商品卡片和商品详情页为准");
        List<RetrievalService.ProductHit> priced = products == null ? List.of() : products.stream()
                .filter(product -> product != null && product.price() != null
                        && product.name() != null && !product.name().isBlank())
                .limit(3)
                .toList();
        if (!priced.isEmpty()) {
            note.append("；店内在售参考价：");
            for (int i = 0; i < priced.size(); i++) {
                if (i > 0) {
                    note.append("、");
                }
                note.append(priced.get(i).name())
                        .append(" ¥")
                        .append(priced.get(i).price().stripTrailingZeros().toPlainString());
            }
        }
        note.append("。）");
        return note.toString();
    }

    public static String merchantDataNote(String reply,
                                          String userMessage,
                                          List<String> history,
                                          Map<String, Object> businessData,
                                          Map<String, Object> draft) {
        if (reply == null || reply.isBlank()) {
            return null;
        }
        List<BigDecimal> allowed = new ArrayList<>();
        allowed.addAll(extractNumbers(userMessage));
        if (history != null) {
            for (String line : history) {
                allowed.addAll(extractNumbers(line));
            }
        }
        collectNumbers(businessData, allowed);
        collectNumbers(draft, allowed);
        if (!hasSuspiciousMoney(reply, allowed)) {
            return null;
        }
        if (reply.contains("以管理后台统计页为准") || reply.contains("以商品确认卡为准")) {
            return null;
        }
        return "（提示：以上金额与经营数字仅供参考，实际请以管理后台统计页和商品确认卡为准。）";
    }

    private static boolean hasSuspiciousMoney(String text, List<BigDecimal> allowed) {
        for (BigDecimal claim : extractMoney(text)) {
            if (!contains(allowed, claim)) {
                return true;
            }
        }
        return false;
    }

    private static List<BigDecimal> extractMoney(String text) {
        List<BigDecimal> values = new ArrayList<>();
        if (text == null) {
            return values;
        }
        Matcher matcher = MONEY_PATTERN.matcher(text);
        while (matcher.find()) {
            String value = matcher.group(1) != null ? matcher.group(1) : matcher.group(2);
            BigDecimal decimal = decimal(value);
            if (decimal != null) {
                values.add(decimal);
            }
        }
        Matcher context = CONTEXT_PRICE_PATTERN.matcher(text);
        while (context.find()) {
            BigDecimal decimal = decimal(context.group(1));
            if (decimal != null) {
                values.add(decimal);
            }
        }
        return values;
    }

    private static List<BigDecimal> extractNumbers(String text) {
        List<BigDecimal> values = new ArrayList<>();
        if (text == null) {
            return values;
        }
        Matcher matcher = NUMBER_PATTERN.matcher(text);
        while (matcher.find()) {
            BigDecimal decimal = decimal(matcher.group());
            if (decimal != null) {
                values.add(decimal);
            }
        }
        return values;
    }

    private static void collectNumbers(Object value, List<BigDecimal> values) {
        if (value == null) {
            return;
        }
        if (value instanceof Map<?, ?> map) {
            for (Object item : map.values()) {
                collectNumbers(item, values);
            }
            return;
        }
        if (value instanceof Iterable<?> items) {
            for (Object item : items) {
                collectNumbers(item, values);
            }
            return;
        }
        if (value instanceof Number number) {
            BigDecimal decimal = decimal(number.toString());
            if (decimal != null) {
                values.add(decimal);
            }
            return;
        }
        if (value instanceof String text) {
            values.addAll(extractNumbers(text));
        }
    }

    private static boolean contains(List<BigDecimal> allowed, BigDecimal claim) {
        for (BigDecimal value : allowed) {
            if (value.subtract(claim).abs().compareTo(TOLERANCE) <= 0) {
                return true;
            }
        }
        return false;
    }

    private static BigDecimal decimal(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            return new BigDecimal(value);
        } catch (NumberFormatException ex) {
            return null;
        }
    }
}
