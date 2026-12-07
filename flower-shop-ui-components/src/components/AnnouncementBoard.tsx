import { useMemo, useState } from "react";
import {
  Bell,
  CalendarDays,
  CheckCheck,
  ChevronRight,
  Eye,
  Pin,
  Sparkles,
  Ticket,
  X,
} from "lucide-react";
import { useShop } from "@/store/shop";
import { CATEGORY_META, type NoticeCategory } from "@/data/mock";
import { formatCount, formatDateTime, pad2, relativeTime } from "@/utils/format";
import { shopStatus, useNow, WEEKDAYS } from "@/hooks/useNow";
import { cn } from "@/utils/cn";

const TABS: { key: NoticeCategory | "all"; label: string }[] = [
  { key: "all", label: "全部" },
  { key: "activity", label: "活动" },
  { key: "new", label: "上新" },
  { key: "holiday", label: "节日" },
  { key: "delivery", label: "配送" },
  { key: "store", label: "门店" },
];

export default function AnnouncementBoard() {
  const { notices, openNotice, markAllRead, unreadCount } = useShop();
  const [tab, setTab] = useState<NoticeCategory | "all">("all");
  const [expanded, setExpanded] = useState(false);
  const now = useNow(1000);
  const status = shopStatus(now);

  const sorted = useMemo(
    () =>
      [...notices].sort(
        (a, b) => Number(b.pinned) - Number(a.pinned) || +new Date(b.publishedAt) - +new Date(a.publishedAt),
      ),
    [notices],
  );

  const pinned = sorted.filter((n) => n.pinned);
  const filtered = sorted.filter((n) => !n.pinned && (tab === "all" || n.category === tab));
  const visible = expanded ? filtered : filtered.slice(0, 4);

  const countOf = (key: NoticeCategory | "all") =>
    key === "all"
      ? sorted.length
      : sorted.filter((n) => n.category === key && !n.pinned).length;

  return (
    <section id="notice-board" className="scroll-mt-24">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
        {/* ---------- 公告栏主面板 ---------- */}
        <div className="animate-fade-up rounded-3xl border border-blush-200/70 bg-white/90 p-5 shadow-card backdrop-blur sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blush-500 to-blush-700 text-white shadow-soft">
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-gold-500 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </span>
              <div>
                <h2 className="font-display text-2xl font-semibold tracking-tight text-plum-900">
                  店铺公告栏
                </h2>
                <p className="mt-0.5 text-[11px] uppercase tracking-[0.28em] text-blush-400">
                  Announcements
                </p>
              </div>
            </div>
            <button
              onClick={markAllRead}
              className="inline-flex items-center gap-1.5 rounded-full border border-blush-200 bg-blush-50 px-3 py-1.5 text-xs font-medium text-blush-700 transition hover:border-blush-400 hover:bg-blush-100"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              全部已读
            </button>
          </div>

          {/* 置顶公告 */}
          {pinned.map((n) => (
            <button
              key={n.id}
              onClick={() => openNotice(n.id)}
              className="paper-texture group mt-5 flex w-full items-center gap-4 overflow-hidden rounded-2xl bg-gradient-to-r from-blush-600 to-blush-400 p-4 text-left text-white shadow-soft transition hover:-translate-y-0.5 sm:p-5"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20 backdrop-blur">
                <Sparkles className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/25 px-2 py-0.5 text-[10px] font-bold tracking-wider">
                    <Pin className="h-3 w-3" /> 置顶
                  </span>
                  <span className="text-[11px] text-white/80">{relativeTime(n.publishedAt)}</span>
                </div>
                <p className="mt-1.5 truncate text-[15px] font-semibold sm:whitespace-normal">
                  {n.title}
                </p>
                <p className="mt-1 truncate text-xs text-white/80">{n.summary}</p>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-white/70 transition group-hover:translate-x-1" />
            </button>
          ))}

          {/* 分类筛选 */}
          <div className="mt-5 flex flex-wrap gap-2">
            {TABS.map((t) => {
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  onClick={() => {
                    setTab(t.key);
                    setExpanded(false);
                  }}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-xs font-medium transition",
                    active
                      ? "bg-plum-800 text-white shadow-soft"
                      : "bg-cream-deep text-plum-500 hover:bg-blush-100 hover:text-blush-700",
                  )}
                >
                  {t.label}
                  <span className={cn("ml-1.5 text-[10px]", active ? "text-blush-200" : "text-plum-500/60")}>
                    {countOf(t.key)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 公告列表 */}
          <ul className="mt-3 divide-y divide-blush-100">
            {visible.map((n) => {
              const isNew = Date.now() - +new Date(n.publishedAt) < 36 * 3600 * 1000;
              return (
                <li key={n.id}>
                  <button
                    onClick={() => openNotice(n.id)}
                    className="group flex w-full items-center gap-3 rounded-xl px-2 py-3.5 text-left transition hover:bg-blush-50/80 sm:gap-4 sm:px-3"
                  >
                    <span
                      className={cn(
                        "hidden w-16 shrink-0 rounded-lg py-1 text-center text-[11px] font-semibold sm:block",
                        CATEGORY_META[n.category].soft,
                      )}
                    >
                      {CATEGORY_META[n.category].label}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        {!n.read && (
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-blush-500" />
                        )}
                        <span
                          className={cn(
                            "truncate text-sm transition group-hover:text-blush-700 sm:text-[15px]",
                            n.read ? "text-plum-700" : "font-semibold text-plum-900",
                          )}
                        >
                          {n.title}
                        </span>
                        {isNew && (
                          <span className="shrink-0 rounded bg-blush-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            NEW
                          </span>
                        )}
                        {n.hot && !isNew && (
                          <span className="hidden shrink-0 rounded bg-gold-400/25 px-1.5 py-0.5 text-[10px] font-bold text-gold-500 sm:inline">
                            HOT
                          </span>
                        )}
                      </span>
                      <span className="mt-1 flex items-center gap-3 text-[11px] text-plum-500/70">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="h-3 w-3" />
                          {formatDateTime(n.publishedAt)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Eye className="h-3 w-3" />
                          {formatCount(n.views)}
                        </span>
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-blush-300 transition group-hover:translate-x-1 group-hover:text-blush-600" />
                  </button>
                </li>
              );
            })}
            {visible.length === 0 && (
              <li className="py-10 text-center text-sm text-plum-500">
                该分类下暂时没有更多公告 🌿
              </li>
            )}
          </ul>

          {filtered.length > 4 && (
            <button
              onClick={() => setExpanded((v) => !v)}
              className="mt-4 w-full rounded-xl border border-dashed border-blush-300 py-2.5 text-xs font-medium text-blush-700 transition hover:bg-blush-50"
            >
              {expanded ? "收起公告列表" : `展开全部 ${filtered.length} 条公告`}
            </button>
          )}
        </div>

        {/* ---------- 侧栏：店铺动态 ---------- */}
        <aside className="animate-fade-up flex flex-col gap-4 [animation-delay:120ms]">
          <div className="relative overflow-hidden rounded-3xl border border-blush-200/70 bg-white/90 p-5 shadow-card">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold tracking-widest text-plum-500">今日营业状态</p>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
                  status.isOpen ? "bg-moss-500/15 text-moss-600" : "bg-plum-700/10 text-plum-700",
                )}
              >
                <span className="relative flex h-1.5 w-1.5">
                  {status.isOpen && (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-moss-500 opacity-70" />
                  )}
                  <span
                    className={cn(
                      "relative inline-flex h-1.5 w-1.5 rounded-full",
                      status.isOpen ? "bg-moss-500" : "bg-plum-700/60",
                    )}
                  />
                </span>
                {status.label}
              </span>
            </div>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-plum-500">当前时间</dt>
                <dd className="flex items-baseline gap-2">
                  <span className="text-xs text-plum-500">
                    {now.getMonth() + 1}月{now.getDate()}日 {WEEKDAYS[now.getDay()]}
                  </span>
                  <span className="font-display text-base font-semibold tabular-nums text-plum-900">
                    {pad2(now.getHours())}:{pad2(now.getMinutes())}:{pad2(now.getSeconds())}
                  </span>
                </dd>
              </div>
              {[
                ["今日已接单", "327 单"],
                ["同城极送", "2 小时达"],
                ["花艺师在线", status.isOpen ? "6 位" : "0 位"],
                ["今日剩余现货车位", "18 席"],
              ].map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-3">
                  <dt className="text-plum-500">{k}</dt>
                  <dd className="font-display text-base font-semibold text-plum-900">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 h-px bg-gradient-to-r from-transparent via-blush-200 to-transparent" />
            <p className="mt-4 text-xs leading-relaxed text-plum-500">
              <span className="font-semibold text-blush-700">小贴士：</span>
              领取的优惠券会自动同步到卡包，结算时勾选即可抵扣；活动券与大额券不可叠加时，系统会为你保留更划算的一张。
            </p>
          </div>

          <div className="relative flex-1 overflow-hidden rounded-3xl border border-blush-200/70 shadow-card">
            <img
              src="https://images.pexels.com/photos/29251219/pexels-photo-29251219.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200"
              alt="门店当日鲜花陈列"
              className="h-full min-h-44 w-full object-cover"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-plum-900/80 via-plum-900/10 to-transparent" />
            <div className="absolute bottom-0 left-0 p-4 text-white">
              <p className="text-[10px] uppercase tracking-[0.3em] text-blush-200">Today&apos;s fresh</p>
              <p className="font-display text-lg font-semibold">门店每日 06:30 到货</p>
            </div>
          </div>
        </aside>
      </div>

      <NoticeModal />
    </section>
  );
}

/* ---------------- 公告详情弹窗 ---------------- */

function NoticeModal() {
  const { activeNotice, closeNotice, claim, coupons, copyCode, toast } = useShop();
  if (!activeNotice) return null;

  const linked = coupons.find((c) => c.id === activeNotice.linkedCouponId);

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-center sm:p-6">
      <div
        className="absolute inset-0 bg-plum-900/45 backdrop-blur-sm"
        onClick={closeNotice}
      />
      <div className="relative max-h-[88vh] w-full max-w-2xl animate-pop overflow-y-auto rounded-3xl bg-white p-6 shadow-soft ring-1 ring-blush-200 sm:p-8">
        <button
          onClick={closeNotice}
          className="absolute right-4 top-4 rounded-full bg-cream-deep p-2 text-plum-500 transition hover:bg-blush-100 hover:text-plum-800"
          aria-label="关闭公告"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex flex-wrap items-center gap-2 pr-10">
          <span
            className={cn(
              "rounded-full px-2.5 py-1 text-[11px] font-semibold",
              CATEGORY_META[activeNotice.category].soft,
            )}
          >
            {CATEGORY_META[activeNotice.category].label}
          </span>
          {activeNotice.pinned && (
            <span className="inline-flex items-center gap-1 rounded-full bg-blush-600 px-2.5 py-1 text-[11px] font-semibold text-white">
              <Pin className="h-3 w-3" /> 置顶公告
            </span>
          )}
          <span className="text-xs text-plum-500">
            发布于 {formatDateTime(activeNotice.publishedAt)} · {relativeTime(activeNotice.publishedAt)}
          </span>
        </div>

        <h3 className="mt-4 font-display text-xl leading-snug font-semibold text-plum-900 sm:text-2xl">
          {activeNotice.title}
        </h3>
        <p className="mt-2 text-sm text-plum-500">{activeNotice.summary}</p>

        <div className="my-5 h-px bg-gradient-to-r from-blush-200 via-blush-100 to-transparent" />

        <div className="space-y-3.5 text-[15px] leading-[1.9] text-plum-700">
          {activeNotice.body.map((p, i) => (
            <p key={i} className={i === 0 ? "font-medium text-plum-800" : undefined}>
              {p}
            </p>
          ))}
        </div>

        {linked && (
          <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-blush-300 bg-blush-50/70 p-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blush-600 text-white">
              <Ticket className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-plum-900">
                {linked.type === "cash" ? `满 ${linked.threshold} 减 ${linked.value}` : linked.sub}
              </p>
              <p className="mt-0.5 truncate text-xs text-plum-500">
                {linked.scope} · 有效期 {linked.validDays} 天 · 券码 {linked.code}
              </p>
            </div>
            {linked.claimed ? (
              <button
                onClick={() => copyCode(linked.code, linked.sub)}
                className="rounded-full border border-blush-300 bg-white px-4 py-2 text-xs font-semibold text-blush-700 transition hover:bg-blush-100"
              >
                复制券码
              </button>
            ) : (
              <button
                onClick={() => {
                  claim(linked.id);
                  toast({ kind: "info", title: "正在跳转到领券中心…", desc: "可在页面下方查看你的卡包" });
                }}
                className="rounded-full bg-plum-800 px-4 py-2 text-xs font-semibold text-white transition hover:bg-plum-900"
              >
                立即领取
              </button>
            )}
          </div>
        )}

        <div className="mt-7 flex flex-wrap justify-end gap-3">
          <button
            onClick={closeNotice}
            className="rounded-full border border-blush-200 px-5 py-2.5 text-sm font-medium text-plum-700 transition hover:bg-blush-50"
          >
            我知道了
          </button>
          {linked && (
            <button
              onClick={() => {
                closeNotice();
                document.getElementById("coupon-center")?.scrollIntoView({ behavior: "smooth" });
              }}
              className="rounded-full bg-gradient-to-r from-blush-600 to-blush-400 px-5 py-2.5 text-sm font-semibold text-white shadow-soft transition hover:brightness-105"
            >
              去领券中心逛逛
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
