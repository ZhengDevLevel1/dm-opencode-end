package com.flower.mall.common.enums;

import lombok.Getter;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;

@Getter
public enum AiKnowledgeScope {

    MALL("商城"),
    FULFILLMENT("履约"),
    MANAGEMENT("管理");

    private final String label;

    AiKnowledgeScope(String label) {
        this.label = label;
    }

    public static AiKnowledgeScope from(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        for (AiKnowledgeScope scope : values()) {
            if (scope.name().equalsIgnoreCase(value.trim())) {
                return scope;
            }
        }
        return null;
    }

    public static List<String> parseCsv(String raw) {
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        List<String> scopes = new ArrayList<>();
        for (String part : raw.split(",")) {
            AiKnowledgeScope scope = from(part);
            if (scope != null && !scopes.contains(scope.name())) {
                scopes.add(scope.name());
            }
        }
        return scopes;
    }

    public static List<String> normalize(Collection<String> raw) {
        LinkedHashSet<String> scopes = new LinkedHashSet<>();
        if (raw != null) {
            for (String value : raw) {
                AiKnowledgeScope scope = from(value);
                if (scope != null) {
                    scopes.add(scope.name());
                }
            }
        }
        return new ArrayList<>(scopes);
    }

    public static String joinCsv(Collection<String> raw) {
        List<String> scopes = normalize(raw);
        return scopes.isEmpty() ? defaultCsv() : String.join(",", scopes);
    }

    public static String defaultCsv() {
        return String.join(",", Arrays.stream(values()).map(Enum::name).toList());
    }
}
