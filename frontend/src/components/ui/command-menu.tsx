import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ChevronDown,
  ClipboardList,
  LayoutDashboard,
  Loader2,
  PackageSearch,
  ReceiptText,
  Search,
  ShoppingBag,
  UsersRound,
  X,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { DURATION, EASE_OUT_SOFT, exitTransition } from "@/lib/motion";
import { useUiStore } from "@/stores/ui";
import { useAuthStore } from "@/stores/auth";
import { useThemeStore } from "@/stores/theme";
import { canSeeRole, navGroups } from "@/app/shell/nav";
import { useStaffMenuVisibility } from "@/hooks/use-staff-menu";
import { queryKeys } from "@/lib/query-keys";
import { adminService, productService, staffService } from "@/lib/services";
import { formatCurrency } from "@/lib/format";
import { roleLabelOf } from "@/lib/permissions";

type CommandSectionKey = "mall" | "staff" | "admin";

interface CommandEntry {
  id: string;
  label: string;
  description?: string;
  icon: typeof Search;
  onSelect: () => void;
}

interface CommandSection {
  key: CommandSectionKey | "recent";
  label: string;
  icon?: typeof Search;
  entries: CommandEntry[];
}

const commandSections: Array<{ key: CommandSectionKey; label: string; icon: typeof Search }> = [
  { key: "mall", label: "商城", icon: ShoppingBag },
  { key: "staff", label: "履约", icon: ClipboardList },
  { key: "admin", label: "管理", icon: LayoutDashboard },
];

const RECENT_KEY = "flower.command.recent";

function readRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function saveRecent(term: string) {
  if (!term.trim()) return;
  try {
    const next = [term, ...readRecent().filter((item) => item !== term)].slice(0, 5);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

export function CommandMenu() {
  const open = useUiStore((state) => state.commandOpen);
  const setOpen = useUiStore((state) => state.setCommandOpen);
  const user = useAuthStore((state) => state.user);
  const reduceMotionSetting = useThemeStore((state) => state.reduceMotion);
  const prefersReducedMotion = useReducedMotion();
  const reduceMotion = Boolean(reduceMotionSetting || prefersReducedMotion);
  const navigate = useNavigate();
  const menuVisibility = useStaffMenuVisibility();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [recent, setRecent] = useState<string[]>(readRecent);
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(() => new Set());

  const trimmed = query.trim();
  const debouncedTrimmed = debouncedQuery.trim();
  const isStaff = user?.role === "STAFF" || user?.role === "ADMIN";
  const isAdmin = user?.role === "ADMIN";

  useEffect(() => {
    if (!open) return;
    setSelected(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    setSelected(0);
  }, [query]);

  useEffect(() => {
    if (!trimmed) {
      setDebouncedQuery("");
      return;
    }
    const timer = window.setTimeout(() => setDebouncedQuery(trimmed), 180);
    return () => window.clearTimeout(timer);
  }, [trimmed]);

  const productQuery = useQuery({
    queryKey: queryKeys.commandProducts(debouncedTrimmed),
    queryFn: () => productService.list({ keyword: debouncedTrimmed, page: 1, size: 5 }),
    enabled: open && debouncedTrimmed.length > 0,
    staleTime: 30_000,
  });

  const staffOrderQuery = useQuery({
    queryKey: queryKeys.staffOrders({ page: 1, size: 5, keyword: debouncedTrimmed }),
    queryFn: () => staffService.orders({ page: 1, size: 5, keyword: debouncedTrimmed }),
    enabled:
      open &&
      debouncedTrimmed.length > 0 &&
      isStaff &&
      menuVisibility.canSee("staff.orders"),
    staleTime: 15_000,
  });

  const userQuery = useQuery({
    queryKey: queryKeys.adminUsers({ page: 1, size: 5, keyword: debouncedTrimmed }),
    queryFn: () => adminService.users({ page: 1, size: 5, keyword: debouncedTrimmed }),
    enabled: open && debouncedTrimmed.length > 0 && isAdmin,
    staleTime: 15_000,
  });

  const pageEntriesBySection = useMemo(() => {
    const sections: Record<CommandSectionKey, CommandEntry[]> = { mall: [], staff: [], admin: [] };
    navGroups.forEach((group) => {
      if (group.roles && !canSeeRole(user?.role, group.roles)) return;
      if (group.auth && !user) return;
      group.items.forEach((item) => {
        if (item.menuKey && !menuVisibility.canSee(item.menuKey)) return;
        if (!item.label.toLowerCase().includes(trimmed.toLowerCase()) && !item.description.toLowerCase().includes(trimmed.toLowerCase())) {
          return;
        }
        sections[group.workbench].push({
          id: `page-${item.to}`,
          label: item.label,
          description: item.description,
          icon: item.icon,
          onSelect: () => navigate(item.to),
        });
      });
    });
    return sections;
  }, [trimmed, user, navigate, menuVisibility]);

  const recentEntries = useMemo<CommandEntry[]>(() => {
    if (trimmed || recent.length === 0) return [];
    return recent.map((term) => ({
      id: `recent-${term}`,
      label: term,
      description: "继续搜索这个关键词",
      icon: Search,
      onSelect: () => {
        setQuery(term);
        inputRef.current?.focus();
      },
    }));
  }, [recent, trimmed]);

  const resultEntriesBySection = useMemo(() => {
    const sections: Record<CommandSectionKey, CommandEntry[]> = { mall: [], staff: [], admin: [] };
    if (!debouncedTrimmed) return sections;
    productQuery.data?.records.forEach((product) => {
      sections.mall.push({
        id: `product-${product.id}`,
        label: product.name,
        description: `${product.category} · ${formatCurrency(product.price)} · 库存 ${product.stock}`,
        icon: PackageSearch,
        onSelect: () => {
          saveRecent(trimmed);
          setRecent(readRecent());
          navigate(`/products/${product.id}`);
        },
      });
    });
    if (isStaff) {
      staffOrderQuery.data?.records.forEach((order) => {
        sections.staff.push({
          id: `order-${order.id}`,
          label: order.orderNo,
          description: `${order.receiverName} · ${order.statusLabel} · ${formatCurrency(order.payAmount)}`,
          icon: ReceiptText,
          onSelect: () => {
            saveRecent(trimmed);
            setRecent(readRecent());
            navigate(`/staff/orders/${order.id}`);
          },
        });
      });
    }
    if (isAdmin) {
      userQuery.data?.records.forEach((item) => {
        sections.admin.push({
          id: `user-${item.id}`,
          label: item.nickname || item.username,
          description: `@${item.username} · ${roleLabelOf(item.role, item.roleLabel)} · ${item.statusLabel}`,
          icon: UsersRound,
          onSelect: () => {
            saveRecent(trimmed);
            setRecent(readRecent());
            navigate(`/admin/users?keyword=${encodeURIComponent(item.username)}`);
          },
        });
      });
    }
    return sections;
  }, [
    trimmed,
    debouncedTrimmed,
    productQuery.data,
    staffOrderQuery.data,
    userQuery.data,
    isStaff,
    isAdmin,
    navigate,
  ]);

  const sections = useMemo<CommandSection[]>(() => {
    const result: CommandSection[] = [];
    if (recentEntries.length > 0) {
      result.push({ key: "recent", label: "最近搜索", icon: Search, entries: recentEntries });
    }
    commandSections.forEach(({ key, label, icon }) => {
      const entries = [...resultEntriesBySection[key], ...pageEntriesBySection[key]];
      if (entries.length > 0) {
        result.push({ key, label, icon, entries });
      }
    });
    return result;
  }, [recentEntries, resultEntriesBySection, pageEntriesBySection]);

  const entries = useMemo(
    () =>
      sections.flatMap((section) =>
        collapsedSections.has(section.key) ? [] : section.entries,
      ),
    [sections, collapsedSections],
  );

  const loading =
    trimmed.length > 0 &&
    (trimmed !== debouncedTrimmed ||
      productQuery.isFetching ||
      (isStaff && staffOrderQuery.isFetching) ||
      (isAdmin && userQuery.isFetching));

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        const ui = useUiStore.getState();
        ui.setCommandOpen(!ui.commandOpen);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    setSelected(0);
  }, [entries.length]);

  useEffect(() => {
    if (!open) return;
    const node = document.querySelector<HTMLElement>(`[data-command-index="${selected}"]`);
    node?.scrollIntoView({ block: "nearest" });
  }, [selected, open]);

  if (!open) return null;

  let flatIndex = -1;

  const toggleSection = (key: string) => {
    setCollapsedSections((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
    inputRef.current?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelected((index) => (entries.length === 0 ? 0 : (index + 1) % entries.length));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelected((index) => (entries.length === 0 ? 0 : (index - 1 + entries.length) % entries.length));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const entry = entries[selected];
      if (entry) {
        if (!entry.id.startsWith("recent-") && trimmed) {
          saveRecent(trimmed);
          setRecent(readRecent());
        }
        entry.onSelect();
        setOpen(false);
        setQuery("");
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[10vh]">
      <div
        className="fade-in absolute inset-0 bg-foreground/30 backdrop-blur-[3px]"
        onClick={() => setOpen(false)}
        aria-hidden
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="全局搜索"
        className="pop-in relative flex w-full max-w-[640px] flex-col overflow-hidden rounded-xl border border-border/60 bg-popover shadow-2xl"
        onKeyDown={handleKeyDown}
      >
        <div className="flex h-12 items-center gap-3 border-b border-border/60 px-4">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索页面、花礼、订单或用户…"
            aria-label="搜索关键词"
            className="h-full flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          {query ? (
            <button
              type="button"
              aria-label="清空搜索"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
          {loading ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> : null}
          <kbd className="hidden rounded border border-border/70 bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:block">
            Esc
          </kbd>
        </div>
        <div className="max-h-[60vh] overflow-y-auto p-2">
          {sections.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <p className="text-sm font-medium">没有找到相关记录</p>
              <p className="mt-1 text-xs text-muted-foreground">
                换个关键词试试，或直接进入页面快捷入口。
              </p>
            </div>
          ) : (
            sections.map((section, sectionIndex) => {
              const SectionIcon = section.icon;
              const collapsed = collapsedSections.has(section.key);
              return (
                <div
                  key={section.key}
                  className={cn(
                    "mb-1 last:mb-0",
                    sectionIndex > 0 && "border-t border-border/50 pt-1",
                  )}
                >
                  <button
                    type="button"
                    aria-expanded={!collapsed}
                    onClick={() => toggleSection(section.key)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") event.stopPropagation();
                    }}
                    className="group flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-accent/40"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                      {SectionIcon ? <SectionIcon className="h-3.5 w-3.5" /> : null}
                    </span>
                    <span className="text-sm font-semibold tracking-wide text-foreground">
                      {section.label}
                    </span>
                    <span className="rounded-full bg-muted px-1.5 py-0.5 font-mono text-[10px] leading-none text-muted-foreground tabular">
                      {section.entries.length}
                    </span>
                    <ChevronDown
                      className={cn(
                        "ml-auto h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-300 ease-[var(--ease-out-soft)]",
                        collapsed && "-rotate-90",
                      )}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {collapsed ? null : (
                      <motion.div
                        key="section-entries"
                        initial={reduceMotion ? false : { opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={
                          reduceMotion
                            ? { opacity: 0, transition: { duration: 0 } }
                            : { opacity: 0, y: -4, transition: exitTransition }
                        }
                        transition={
                          reduceMotion
                            ? { duration: 0 }
                            : { duration: DURATION.base, ease: EASE_OUT_SOFT }
                        }
                        className="will-change-transform"
                      >
                        {section.entries.map((entry) => {
                          flatIndex += 1;
                          const index = flatIndex;
                          const Icon = entry.icon;
                          return (
                            <button
                              key={entry.id}
                              type="button"
                              data-command-index={index}
                              onMouseEnter={() => setSelected(index)}
                              onClick={() => {
                                if (!entry.id.startsWith("recent-") && trimmed) {
                                  saveRecent(trimmed);
                                  setRecent(readRecent());
                                }
                                entry.onSelect();
                                setOpen(false);
                                if (!entry.id.startsWith("recent-")) setQuery("");
                              }}
                              className={cn(
                                "flex w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors",
                                selected === index
                                  ? "bg-accent text-accent-foreground"
                                  : "hover:bg-accent/50",
                              )}
                            >
                              <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-medium">{entry.label}</span>
                                {entry.description ? (
                                  <span className="block truncate text-[11px] text-muted-foreground">
                                    {entry.description}
                                  </span>
                                ) : null}
                              </span>
                              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-0" />
                            </button>
                          );
                        })}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })
          )}
        </div>
        <div className="flex items-center justify-between border-t border-border/60 px-4 py-2 text-[10px] text-muted-foreground">
          <span>↑↓ 选择 · Enter 打开 · Esc 关闭</span>
          <span>花屿 Bloom Isle</span>
        </div>
      </div>
    </div>
  );
}
