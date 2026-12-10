package com.flower.ai.service;

import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

public final class TextRelevance {

    private static final List<String> FLOWER_TERMS = List.of(
            "花束", "鲜花", "花卉", "花材", "花店", "花语", "花瓶", "花期", "花朵", "花草",
            "花礼", "花艺", "花苞", "花瓣", "花香", "花色", "养花", "买花", "选花", "送花",
            "用花", "插花", "花篮", "花环", "花盒", "绿植", "植物", "盆栽", "多肉", "盆景",
            "玫瑰", "百合", "康乃馨", "郁金香", "向日葵", "满天星", "绣球", "桔梗", "雏菊",
            "芍药", "牡丹", "月季", "兰花", "茉莉", "栀子", "山茶", "梅花", "桃花", "樱花",
            "荷花", "睡莲", "红掌", "马蹄莲", "天堂鸟", "鹤望兰", "洋甘菊", "小苍兰", "尤加利",
            "发财树", "龟背竹", "绿萝", "香槟",
            "生日", "纪念", "求婚", "表白", "约会", "婚礼", "婚庆", "订婚", "开业", "庆典",
            "探望", "慰问", "节日", "母亲节", "父亲节", "情人节", "七夕", "教师节", "毕业",
            "春节", "新年", "圣诞", "中秋", "端午", "感恩节", "妇女节", "儿童节", "音乐节",
            "演唱会",
            "妈妈", "母亲", "爸爸", "父亲", "女友", "男朋友", "女朋友", "爱人", "老婆", "老公",
            "闺蜜", "朋友", "同事", "客户", "领导", "老师", "长辈", "自己", "孩子", "宝宝",
            "学生", "新手",
            "浪漫", "温柔", "清新", "淡雅", "复古", "简约", "高级", "气质", "可爱", "唯美",
            "颜色", "色系", "配色", "包装", "卡片", "贺卡", "丝带", "仪式感", "惊喜", "档次",
            "质感", "氛围", "治愈", "元气", "少女", "小众", "百搭", "平价", "显白", "拍照",
            "韩式", "日式", "法式", "森系", "田园", "莫兰迪", "奶油风",
            "养护", "保鲜", "换水", "剪根", "水位", "香味", "香气", "好养", "存活", "枯萎",
            "黄叶",
            "预算", "价格", "价位", "优惠", "折扣", "促销", "活动", "库存", "现货", "补货",
            "销量", "热销", "新品", "规格", "尺寸", "配送", "送达", "自提", "骑手", "快递",
            "包邮", "订单", "下单", "售后", "退款", "补发", "签收", "破损", "压花", "验收",
            "经营", "销售", "成交", "客单", "上新", "上架", "商品", "利润", "成本", "毛利",
            "履约", "供应商", "门店", "员工", "排班", "营销", "会员", "复购", "客诉", "投诉",
            "春季", "夏季", "秋季", "冬季", "春日", "夏日", "秋日", "冬日", "早春", "深秋",
            "秋意", "春意", "季节", "当季", "应季", "搭配", "心意", "祝福", "礼物",
            "礼品", "礼盒", "送礼", "送人", "桃李"
    );

    private static final List<String> OFF_TOPIC_TERMS = List.of(
            "天气", "气温", "下雨", "台风", "雾霾", "新闻", "头条", "游戏", "电影", "电视剧",
            "综艺", "音乐", "歌曲", "歌手", "明星", "八卦", "体育", "足球", "篮球", "比赛",
            "奥运", "冬奥", "旅游", "景点", "攻略", "美食", "菜谱", "做饭", "食谱", "餐厅",
            "减肥", "健身", "瑜伽", "运动", "户外运动", "医疗", "诊断", "药物",
            "疾病", "感冒", "发烧",
            "看病", "挂号", "养生", "股票", "基金", "理财", "保险", "房产", "买房", "贷款",
            "利率", "投资", "手机推荐", "手机测评", "电脑配置", "电脑维修", "编程", "代码",
            "算法", "软件", "硬件", "计算机网络", "网络技术", "服务器", "数据库", "bug", "java",
            "python", "javascript", "typescript", "html", "css", "sql", "论文", "作业", "考试",
            "学习方法", "学习计划", "英语", "翻译", "数学", "物理", "化学", "历史事件",
            "历史人物", "地理", "政治", "哲学", "法律", "合同", "诉讼", "律师", "星座",
            "运势", "彩票", "赌博", "花费", "移植", "盆地"
    );

    private static final Set<String> STOP_BIGRAMS = Set.of(
            "怎么", "什么", "可以", "适合", "推荐", "一下", "这个", "那个", "今天", "现在",
            "需要", "如何", "是否", "有没", "没有", "还是", "就是", "比较", "一点", "一些",
            "我们", "你们", "他们", "如果", "因为", "所以", "但是", "而且", "或者", "以及",
            "进行", "使用", "知道", "觉得", "希望", "想要", "应该", "可能", "已经", "正在",
            "一个", "这款", "那款", "哪些", "哪个", "多少", "多久", "为什", "怎样"
    );

    private TextRelevance() {
    }

    public static boolean isRelevant(String candidate, String... contexts) {
        if (candidate == null || candidate.isBlank()) {
            return false;
        }
        String text = candidate.trim();
        if (QuestionAdmission.fallbackCategory(text) != QuestionAdmission.Category.FLOWER) {
            return false;
        }
        String normalized = text.toLowerCase(Locale.ROOT);
        if (containsAny(normalized, FLOWER_TERMS)) {
            return true;
        }
        if (containsAny(normalized, OFF_TOPIC_TERMS)) {
            return false;
        }
        return sharesBigram(normalized, contexts);
    }

    public static boolean isOffTopic(String text) {
        if (text == null || text.isBlank()) {
            return true;
        }
        return QuestionAdmission.fallbackCategory(text) != QuestionAdmission.Category.FLOWER;
    }

    private static boolean sharesBigram(String text, String... contexts) {
        if (contexts == null || contexts.length == 0) {
            return false;
        }
        Set<String> candidateGrams = bigrams(text);
        if (candidateGrams.isEmpty()) {
            return false;
        }
        for (String context : contexts) {
            if (context == null || context.isBlank()) {
                continue;
            }
            for (String gram : bigrams(context.toLowerCase(Locale.ROOT))) {
                if (candidateGrams.contains(gram)) {
                    return true;
                }
            }
        }
        return false;
    }

    private static Set<String> bigrams(String text) {
        String normalized = text.replaceAll("[^0-9a-z\\u4e00-\\u9fa5]", "");
        Set<String> grams = new HashSet<>();
        for (int i = 0; i + 1 < normalized.length(); i++) {
            String gram = normalized.substring(i, i + 2);
            if (STOP_BIGRAMS.contains(gram)) {
                continue;
            }
            if (Character.isDigit(gram.charAt(0)) && Character.isDigit(gram.charAt(1))) {
                continue;
            }
            grams.add(gram);
        }
        return grams;
    }

    private static boolean containsAny(String text, List<String> terms) {
        for (String term : terms) {
            if (text.contains(term)) {
                return true;
            }
        }
        return false;
    }
}
