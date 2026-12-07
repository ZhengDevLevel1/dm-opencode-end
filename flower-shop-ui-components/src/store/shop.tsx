import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CheckCircle2, Info, PartyPopper, X } from "lucide-react";
import { COUPONS, NOTICES, type Coupon, type Notice } from "@/data/mock";
import { cn } from "@/utils/cn";

export type CouponState = Coupon & {
  claimed: boolean;
  claiming: boolean;
  claimedAt?: number;
};

export type NoticeState = Notice & { read: boolean };

export type ToastKind = "success" | "info" | "warn";

export interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  desc?: string;
}

interface ShopValue {
  notices: NoticeState[];
  coupons: CouponState[];
  unreadCount: number;
  claimedCoupons: CouponState[];
  drawerOpen: boolean;
  setDrawerOpen: (v: boolean) => void;
  activeNotice: NoticeState | null;
  activeCouponId: string | null;
  claim: (id: string) => void;
  claimAll: () => void;
  resetDemo: () => void;
  copyCode: (code: string, name?: string) => void;
  removeCoupon: (id: string) => void;
  openNotice: (id: string) => void;
  closeNotice: () => void;
  markAllRead: () => void;
  toast: (t: Omit<Toast, "id">) => void;
}

const ShopContext = createContext<ShopValue | null>(null);

const withState = <T, S>(list: T[], initial: () => S) =>
  list.map((item) => ({ ...item, ...initial() })) as (T & S)[];

export function ShopProvider({ children }: { children: ReactNode }) {
  const [notices, setNotices] = useState<NoticeState[]>(() =>
    withState(NOTICES, () => ({ read: false })),
  );
  const [coupons, setCoupons] = useState<CouponState[]>(() =>
    withState(COUPONS, () => ({ claimed: false, claiming: false })),
  );
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeNoticeId, setActiveNoticeId] = useState<string | null>(null);
  const [activeCouponId, setActiveCouponId] = useState<string | null>(null);
  const toastId = useRef(0);

  const toast = useCallback((t: Omit<Toast, "id">) => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev.slice(-2), { ...t, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((x) => x.id !== id));
    }, 3600);
  }, []);

  /** 领取优惠券（仅前端演示） */
  const claim = useCallback(
    (id: string) => {
      const target = coupons.find((c) => c.id === id);
      if (!target) return;

      if (target.claimed) {
        toast({ kind: "info", title: "这张券已在你的卡包里啦", desc: `${target.code} 可直接复制使用` });
        return;
      }
      if (target.taken >= target.total) {
        toast({ kind: "warn", title: "手慢了，这张券已被抢光", desc: "去看看其他好券吧" });
        return;
      }
      if (target.claiming) return;

      setCoupons((prev) =>
        prev.map((c) => (c.id === id ? { ...c, claiming: true } : c)),
      );

      // 模拟接口请求
      window.setTimeout(() => {
        setCoupons((prev) =>
          prev.map((c) =>
            c.id === id
              ? {
                  ...c,
                  claiming: false,
                  claimed: true,
                  claimedAt: Date.now(),
                  taken: Math.min(c.total, c.taken + 1),
                }
              : c,
          ),
        );
        setActiveCouponId(id);
        window.setTimeout(() => setActiveCouponId((cur) => (cur === id ? null : cur)), 900);
        toast({
          kind: "success",
          title: `「${target.sub}」领取成功`,
          desc: `有效期 ${target.validDays} 天 · 券码 ${target.code}`,
        });
      }, 650);
    },
    [coupons, toast],
  );

  const claimAll = useCallback(() => {
    const available = coupons.filter(
      (c) => !c.claimed && c.taken < c.total && !c.claiming,
    );
    if (available.length === 0) {
      toast({ kind: "info", title: "能领的券你都领过了", desc: "去卡包看看吧" });
      return;
    }
    available.forEach((c) => {
      setCoupons((prev) => prev.map((x) => (x.id === c.id ? { ...x, claiming: true } : x)));
    });
    window.setTimeout(() => {
      setCoupons((prev) =>
        prev.map((c) =>
          available.some((a) => a.id === c.id)
            ? { ...c, claiming: false, claimed: true, claimedAt: Date.now(), taken: Math.min(c.total, c.taken + 1) }
            : c,
        ),
      );
      toast({
        kind: "success",
        title: `一键领取 ${available.length} 张优惠券`,
        desc: "已同步到「我的卡包」，下单时可直接勾选",
      });
    }, 750);
  }, [coupons, toast]);

  const resetDemo = useCallback(() => {
    setCoupons(withState(COUPONS, () => ({ claimed: false, claiming: false })));
    toast({ kind: "info", title: "演示已重置", desc: "所有优惠券恢复为可领取状态" });
  }, [toast]);

  const copyCode = useCallback(
    (code: string, name?: string) => {
      const done = () =>
        toast({ kind: "success", title: "券码已复制", desc: `${code} · ${name ?? ""}` });
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(code).then(done).catch(done);
      } else {
        done();
      }
    },
    [toast],
  );

  const removeCoupon = useCallback(
    (id: string) => {
      setCoupons((prev) =>
        prev.map((c) => (c.id === id ? { ...c, claimed: false, claimedAt: undefined } : c)),
      );
      toast({ kind: "info", title: "已作废该优惠券", desc: "演示操作，刷新状态已更新" });
    },
    [toast],
  );

  const openNotice = useCallback((id: string) => {
    setActiveNoticeId(id);
    setNotices((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const closeNotice = useCallback(() => setActiveNoticeId(null), []);

  const markAllRead = useCallback(() => {
    setNotices((prev) => prev.map((n) => ({ ...n, read: true })));
    toast({ kind: "info", title: "全部公告已标记为已读" });
  }, [toast]);

  const value = useMemo<ShopValue>(() => {
    const activeNotice = notices.find((n) => n.id === activeNoticeId) ?? null;
    return {
      notices,
      coupons,
      unreadCount: notices.filter((n) => !n.read).length,
      claimedCoupons: coupons.filter((c) => c.claimed),
      drawerOpen,
      setDrawerOpen,
      activeNotice,
      activeCouponId,
      claim,
      claimAll,
      resetDemo,
      copyCode,
      removeCoupon,
      openNotice,
      closeNotice,
      markAllRead,
      toast,
    };
  }, [
    notices,
    coupons,
    drawerOpen,
    activeNoticeId,
    activeCouponId,
    claim,
    claimAll,
    resetDemo,
    copyCode,
    removeCoupon,
    openNotice,
    closeNotice,
    markAllRead,
    toast,
  ]);

  return (
    <ShopContext.Provider value={value}>
      {children}
      <ToastStack toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
    </ShopContext.Provider>
  );
}

export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error("useShop 必须在 ShopProvider 内使用");
  return ctx;
}

/* ---------------- Toast 视觉 ---------------- */

const TOAST_STYLE: Record<ToastKind, { ring: string; icon: ReactNode; accent: string }> = {
  success: {
    ring: "ring-blush-200",
    accent: "bg-blush-600",
    icon: <PartyPopper className="h-4 w-4" />,
  },
  info: {
    ring: "ring-blush-200",
    accent: "bg-moss-600",
    icon: <CheckCircle2 className="h-4 w-4" />,
  },
  warn: {
    ring: "ring-gold-400/50",
    accent: "bg-gold-500",
    icon: <Info className="h-4 w-4" />,
  },
};

function ToastStack({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  return (
    <div className="pointer-events-none fixed bottom-6 left-1/2 z-[90] flex w-[min(92vw,26rem)] -translate-x-1/2 flex-col gap-2">
      {toasts.map((t) => {
        const style = TOAST_STYLE[t.kind];
        return (
          <div
            key={t.id}
            className={cn(
              "pointer-events-auto flex animate-pop items-start gap-3 rounded-2xl bg-white/95 p-3.5 shadow-soft ring-1 backdrop-blur",
              style.ring,
            )}
          >
            <span
              className={cn(
                "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white",
                style.accent,
              )}
            >
              {style.icon}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-plum-900">{t.title}</p>
              {t.desc && <p className="mt-0.5 text-xs leading-relaxed text-plum-500">{t.desc}</p>}
            </div>
            <button
              onClick={() => onDismiss(t.id)}
              className="rounded-full p-1 text-plum-500/60 transition hover:bg-cream-deep hover:text-plum-700"
              aria-label="关闭提示"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
