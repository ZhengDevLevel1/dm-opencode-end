package com.flower.ai.service;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class TextRelevanceTest {

    @Test
    void acceptsFlowerRelatedWords() {
        assertThat(TextRelevance.isRelevant("生日惊喜", "秋天")).isTrue();
        assertThat(TextRelevance.isRelevant("温柔一点", "生日")).isTrue();
        assertThat(TextRelevance.isRelevant("去医院探望送什么花", "探望")).isTrue();
        assertThat(TextRelevance.isRelevant("预算友好", "学生党")).isTrue();
    }

    @Test
    void rejectsOffTopicWords() {
        assertThat(TextRelevance.isRelevant("学习编程", "生日")).isFalse();
        assertThat(TextRelevance.isRelevant("如何学习Java编程", "送女朋友")).isFalse();
        assertThat(TextRelevance.isRelevant("1+1等于几", "生日")).isFalse();
        assertThat(TextRelevance.isRelevant(" ", "生日")).isFalse();
    }

    @Test
    void rejectsWeatherEvenWhenContextOverlaps() {
        assertThat(TextRelevance.isRelevant("今天天气怎么样", "今天送什么花")).isFalse();
        assertThat(TextRelevance.isRelevant("股票走势", "推荐玫瑰花束")).isFalse();
    }

    @Test
    void acceptsContextOverlapOnlyWords() {
        assertThat(TextRelevance.isRelevant("适合办公室摆放吗", "办公室绿植推荐")).isTrue();
        assertThat(TextRelevance.isRelevant("纪念日推荐", "纪念日送女朋友什么花")).isTrue();
    }
}
