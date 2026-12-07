import { useState } from "react";
import { Heart, Search, ShoppingBag, Ticket } from "lucide-react";
import { useShop } from "@/store/shop";

const NAV = [
  { label: "首页", href: "#top" },
  { label: "本期花单", href: "#flower-grid" },
  { label: "店铺公告", href: "#notice-board" },
  { label: "领券中心", href: "#coupon-center" },
  { label: "花艺定制", href: "#story" },
];

export default function Header() {
  const { claimedCoupons, setDrawerOpen, toast, unreadCount } = useShop();
  const [query, setQuery] = useState("");

  return (
    <header className="sticky top-0 z-50 border-b border-blush-200/60 bg-cream/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6">
        {/* Logo */}
        <a href="#top" className="flex shrink-0 items-center gap-2.5">
          <span className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-blush-500 to-blush-700 text-white shadow-soft">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden>
              <path d="M12 2.6c1.9 2.3 2.9 4.5 2.9 6.6 0 1.2-.3 2.2-.9 3.1 1.2-.6 2.4-.9 3.6-.9 2 0 4 .8 6 2.3-1.9 2.4-4.1 3.6-6.4 3.6-1.5 0-3-.5-4.4-1.5.2 1.5-.1 3-1.1 4.4L12 23.4l-.1-.1c-1-1.5-1.3-3-1.1-4.5-1.4 1-2.9 1.5-4.4 1.5-2.3 0-4.5-1.2-6.4-3.6 2-1.5 4-2.3 6-2.3 1.2 0 2.4.3 3.6.9-.6-.9-.9-1.9-.9-3.1 0-2.1 1-4.3 2.9-6.6Z" />
            </svg>
          </span>
          <span className="leading-none">
            <span className="block font-display text-lg font-semibold tracking-tight text-plum-900">
              拾花 SHIHUA
            </span>
            <span className="mt-0.5 block text-[10px] tracking-[0.3em] text-blush-400">
              FLOWER STUDIO
            </span>
          </span>
        </a>

        {/* 导航 */}
        <nav className="ml-4 hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <a
              key={n.href}
              href={n.href}
              className="relative rounded-full px-3.5 py-2 text-sm font-medium text-plum-700 transition hover:bg-blush-100/80 hover:text-blush-700"
            >
              {n.label}
              {n.label === "店铺公告" && unreadCount > 0 && (
                <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-blush-600" />
              )}
            </a>
          ))}
        </nav>

        {/* 搜索 */}
        <form
          className="ml-auto hidden min-w-0 flex-1 md:block md:max-w-xs"
          onSubmit={(e) => {
            e.preventDefault();
            toast({
              kind: "info",
              title: query ? `正在搜索「${query}」` : "请输入想要的花材",
              desc: "搜索功能为演示交互，暂未接入商品库",
            });
          }}
        >
          <label className="flex items-center gap-2 rounded-full border border-blush-200 bg-white/80 px-3.5 py-2 transition focus-within:border-blush-400 focus-within:bg-white">
            <Search className="h-4 w-4 shrink-0 text-blush-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索玫瑰、芍药、花盒…"
              className="min-w-0 flex-1 bg-transparent text-sm text-plum-900 placeholder:text-plum-500/60 focus:outline-none"
            />
            <kbd className="hidden shrink-0 rounded bg-cream-deep px-1.5 py-0.5 text-[10px] text-plum-500 sm:block">
              Enter
            </kbd>
          </label>
        </form>

        {/* 右侧动作 */}
        <div className="ml-auto flex items-center gap-1.5 md:ml-0">
          <button
            onClick={() => setDrawerOpen(true)}
            className="relative hidden items-center gap-1.5 rounded-full border border-blush-200 bg-white/80 px-3 py-2 text-xs font-semibold text-plum-800 transition hover:border-blush-400 hover:bg-blush-50 sm:flex"
          >
            <Ticket className="h-4 w-4 text-blush-600" />
            卡包 {claimedCoupons.length}
          </button>
          <button
            className="relative rounded-full p-2.5 text-plum-700 transition hover:bg-blush-100"
            aria-label="收藏"
          >
            <Heart className="h-5 w-5" />
          </button>
          <button
            onClick={() => toast({ kind: "info", title: "花篮里有 2 束鲜花", desc: "购物车为演示交互" })}
            className="relative rounded-full p-2.5 text-plum-700 transition hover:bg-blush-100"
            aria-label="花篮"
          >
            <ShoppingBag className="h-5 w-5" />
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-blush-600 px-1 text-[10px] font-bold text-white">
              2
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
