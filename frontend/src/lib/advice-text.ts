const ADVICE_REPLACEMENTS: Array<[RegExp, string]> = [
  [/推荐曝光日志/gi, "推荐日志"],
  [/推荐曝光/gi, "推荐日志"],
  [/曝光商品/gi, "推荐日志商品"],
  [/曝光数据/gi, "推荐日志数据"],
  [/曝光与覆盖/gi, "推荐日志与覆盖"],
  [/高频曝光/gi, "高频推荐商品"],
  [/曝光来源/gi, "日志来源"],
  [/\bexposure\.averageFactorScores\b/gi, "推荐日志商品因子平均分"],
  [/\bexposure\.festivalMix\b/gi, "推荐日志节日分布"],
  [/\bexposure\.distinctProducts\b/gi, "推荐日志覆盖商品数"],
  [/\bexposure\.topProducts\b/gi, "高频推荐商品"],
  [/\bexposure\.requests\b/gi, "推荐日志请求"],
  [/\bexposure\.distinctUsers\b/gi, "推荐日志用户数"],
  [/\bdistinctProducts\b/gi, "覆盖商品数"],
  [/\bdistinctUsers\b/gi, "用户数"],
  [/\bactiveUsers\b/gi, "活跃用户数"],
  [/\bfestivalMix\b/gi, "节日分布"],
  [/\baverageFactorScores\b/gi, "商品因子平均分"],
  [/\bavgFactorScores\b/gi, "商品因子平均分"],
  [/\bfactorScores\b/gi, "因子分"],
  [/\bmaxPerCategory\b/gi, "每类最多推荐数"],
  [/\bcoldStartRatio\b/gi, "冷启动占比"],
  [/\bpopularity均值\b/gi, "平均热度"],
  [/\bengagement\.averageRating\b/gi, "平均评分"],
  [/\baverageRating\b/gi, "平均评分"],
  [/\blowRatingShare\b/gi, "低分评价占比"],
  [/\breviewsCreated\b/gi, "新增评价数"],
  [/\bbusiness\.orderCount\b/gi, "订单数"],
  [/\bpaidOrderCount\b/gi, "已支付订单数"],
  [/\bengagement\.clickViewRate\b/gi, "点击率"],
  [/\bclickViewRate\b/gi, "点击率"],
  [/\bprecisionAt10\b/gi, "前 10 推荐准确率"],
  [/\brecallAt10\b/gi, "前 10 召回率"],
  [/\bhitRate\b/gi, "命中率"],
  [/\bcoverage\b/gi, "覆盖率"],
  [/\bpopularity\b/gi, "热度"],
  [/\brequests\b/gi, "请求次数"],
  [/\bviews\b/gi, "浏览量"],
  [/\bclicks\b/gi, "点击量"],
  [/\bgmv\b/gi, "成交额"],
  [/\bGMV\s*[:：=]?\s*[¥￥]?\s*(?=\d)/gi, "成交额："],
  [/\bCTR\s*[:：=]?\s*(?=\d)/gi, "点击率："],
  [/\bengagement\s*[：:]\s*/gi, "行为数据："],
  [/\bbusiness\s*[：:]\s*/gi, "经营数据："],
  [/\bevaluation\s*[：:]\s*/gi, "离线评估："],
  [/\bcatalog\s*[：:]\s*/gi, "商品数据："],
  [/\bexposure\s*[：:]\s*/gi, "推荐日志："],
  [/\bengagement\./gi, ""],
  [/\bbusiness\./gi, ""],
  [/\bevaluation\./gi, ""],
  [/\bcatalog\./gi, ""],
  [/\bexposure\./gi, "推荐日志"],
  [/\s*=\s*/g, "："],
  [/\bGMV\b/gi, "成交额"],
  [/\bCTR\b/gi, "点击率"],
  [/\bP95\b/gi, "95 分位"],
  [/Precision@10/gi, "前 10 推荐准确率"],
  [/Recall@10/gi, "前 10 召回率"],
  [/\bHitRate\b/gi, "命中率"],
  [/\bROAS\b/gi, "投入产出比"],
  [/\bSKU\b/gi, "商品规格"],
  [/\bUV\b/gi, "访客数"],
  [/\bPV\b/gi, "浏览量"],
  [/\bTop\s*5\b/gi, "前 5"],
  [/\bLOW\b/gi, "低"],
  [/\bMEDIUM\b/gi, "中"],
  [/\bHIGH\b/gi, "高"],
  [/\brating\b/gi, "评分"],
  [/\bcontent\b/gi, "内容"],
  [/\bfestival\b/gi, "节日"],
  [/\{\s*\}/g, ""],
  [/曝光/gi, "推荐日志"],
];

const RATIO_LABELS = [
  "冷启动占比",
  "覆盖率",
  "点击率",
  "低分评价占比",
  "前 10 推荐准确率",
  "前 10 召回率",
  "命中率",
];

const RATIO_PATTERN = new RegExp(
  `(${RATIO_LABELS.map((label) =>
    label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  ).join("|")})\\s*(?:[：:]\\s*)?(\\d+(?:\\.\\d+)?)(%?)`,
  "g",
);

function formatRatioValues(text: string): string {
  return text.replace(RATIO_PATTERN, (match, label: string, value: string, percent: string) => {
    if (percent) return `${label}：${value}%`;
    const number = Number(value);
    if (!Number.isFinite(number)) return match;
    if (number <= 1) {
      return `${label}：${Math.round(number * 1000) / 10}%`;
    }
    return `${label}：${value}%`;
  });
}

function cleanupAdvicePunctuation(text: string): string {
  return text
    .replace(/。\s*[；;]/g, "。")
    .replace(/[；;]\s*。/g, "。")
    .replace(/。\s*[，,]/g, "。")
    .replace(/[：:]\s*[；;]/g, "；")
    .replace(/[，,]\s*[；;]/g, "；")
    .replace(/[；;]\s*[，,]/g, "；")
    .replace(/[；;]{2,}/g, "；")
    .replace(/。{2,}/g, "。")
    .replace(/：{2,}/g, "：")
    .replace(/\s+([，。；：])/g, "$1")
    .replace(/([\u4e00-\u9fa5])\s+(?=[\u4e00-\u9fa5])/g, "$1")
    .replace(/([\u4e00-\u9fa5])\s+(?=\d)/g, "$1")
    .replace(/(\d|%)\s+(?=[\u4e00-\u9fa5])/g, "$1")
    .replace(/[；;]\s*$/, "")
    .trim();
}

export function localizeAdviceText(value?: string | null): string {
  if (!value) return "";
  const localized = ADVICE_REPLACEMENTS.reduce(
    (text, [pattern, replacement]) => text.replace(pattern, replacement),
    value,
  );
  return cleanupAdvicePunctuation(formatRatioValues(localized));
}

export function localizeAdviceTexts(values?: string[] | null): string[] {
  if (!values?.length) return [];
  return values.map((value) => localizeAdviceText(value));
}

export function joinLocalizedAdviceTexts(values?: string[] | null): string {
  return localizeAdviceTexts(values)
    .map((value) => value.replace(/[。；;]\s*$/, ""))
    .join("；");
}
