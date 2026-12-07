import { Clock3, Megaphone, MoveRight } from "lucide-react";
import { useShop } from "@/store/shop";
import { CATEGORY_META } from "@/data/mock";
import { formatClock, useNow, WEEKDAYS } from "@/hooks/useNow";
import { pad2 } from "@/utils/format";

export default function AnnouncementTicker() {
  const { notices, openNotice, unreadCount } = useShop();
  const now = useNow(1000);

  const items = [...notices]
    .sort((a, b) => +new Date(b.publishedAt) - +new Date(a.publishedAt))
    .slice(0, 6);

  const strip = (id: string, keySuffix = "") => {
    const n = notices.find((x) => x.id === id)!;
    return (
      <button
        key={id + keySuffix}
        onClick={() => openNotice(id)}
        className="group inline-flex shrink-0 items-center gap-2 px-5 text-[13px] text-blush-100/90 transition hover:text-white"
      >
        <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-medium tracking-wide">
          {CATEGORY_META[n.category].label}
        </span>
        <span className="max-w-[62vw] truncate sm:max-w-none">{n.title}</span>
        <span className="text-white/30">·</span>
      </button>
    );
  };

  return (
    <div className="relative z-40 bg-plum-800 text-white">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2 sm:px-6">
        <span className="flex shrink-0 items-center gap-1.5 text-[11px] font-semibold tracking-[0.18em] text-gold-400">
          <Megaphone className="h-3.5 w-3.5" />
          公告
        </span>
        <span className="hidden h-3 w-px shrink-0 bg-white/20 sm:block" />
        <div className="relative min-w-0 flex-1 overflow-hidden">
          <div className="marquee-track flex w-max animate-marquee">
            {items.map((n) => strip(n.id))}
            {items.map((n) => strip(n.id, "-copy"))}
          </div>
        </div>

        {/* 右侧：状态 + 实时时钟 */}
        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden items-center rounded-full bg-blush-600/90 px-2 py-0.5 text-[11px] font-medium text-white sm:flex">
            {unreadCount} 条未读
          </span>
          <a
            href="#notice-board"
            className="hidden items-center gap-1 text-[12px] text-blush-200 transition hover:text-white md:flex"
          >
            查看全部
            <MoveRight className="h-3.5 w-3.5" />
          </a>
          <time
            dateTime={now.toISOString()}
            className="flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium tabular-nums text-blush-100"
            aria-label="当前时间"
          >
            <Clock3 className="h-3 w-3 text-gold-400" />
            <span>
              {formatClock(now, false)}
              <span className="hidden sm:inline">:{pad2(now.getSeconds())}</span>
            </span>
            <span className="hidden text-white/40 sm:inline">·</span>
            <span className="hidden sm:inline">{WEEKDAYS[now.getDay()]}</span>
          </time>
        </div>
      </div>
    </div>
  );
}
