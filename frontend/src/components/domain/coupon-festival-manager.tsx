import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarHeart, Pencil, Plus, Trash2 } from "lucide-react";
import { adminService } from "@/lib/services";
import { getErrorMessage } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import { useAdminCouponFestivalsQuery } from "@/hooks/queries";
import { toast } from "@/stores/toast";
import type {
  CouponFestivalSaveRequest,
  CouponFestivalVO,
} from "@/types/api";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

interface FestivalFormState {
  name: string;
  startDate: string;
  endDate: string;
}

const FESTIVAL_REFERENCE_YEAR = 2024;

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function toFestivalDate(month: number, day: number) {
  return `${FESTIVAL_REFERENCE_YEAR}-${pad(month)}-${pad(day)}`;
}

const EMPTY_FESTIVAL_FORM: FestivalFormState = {
  name: "",
  startDate: toFestivalDate(1, 1),
  endDate: toFestivalDate(1, 1),
};

function toFestivalForm(festival: CouponFestivalVO): FestivalFormState {
  return {
    name: festival.name,
    startDate: toFestivalDate(festival.startMonth, festival.startDay),
    endDate: toFestivalDate(festival.endMonth, festival.endDay),
  };
}

function parseMonthDay(value: string) {
  const [, month, day] = value.split("-").map(Number);
  return { month, day };
}

export function CouponFestivalManager() {
  const queryClient = useQueryClient();
  const festivalsQuery = useAdminCouponFestivalsQuery();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CouponFestivalVO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CouponFestivalVO | null>(null);
  const [form, setForm] = useState<FestivalFormState>(EMPTY_FESTIVAL_FORM);
  const [formError, setFormError] = useState("");
  const festivals = festivalsQuery.data ?? [];

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.adminCouponFestivals });
    void queryClient.invalidateQueries({ queryKey: queryKeys.adminCoupons });
  };

  const saveMutation = useMutation({
    mutationFn: (body: CouponFestivalSaveRequest) =>
      editing
        ? adminService.updateCouponFestival(editing.id, body)
        : adminService.createCouponFestival(body),
    onSuccess: () => {
      toast.success(editing ? "节日已更新" : "节日已创建");
      setDialogOpen(false);
      setEditing(null);
      setForm(EMPTY_FESTIVAL_FORM);
      invalidate();
    },
    onError: (error) => setFormError(getErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminService.deleteCouponFestival(id),
    onSuccess: () => {
      toast.success("节日已删除");
      setDeleteTarget(null);
      invalidate();
    },
    onError: (error) => {
      toast.error("删除节日失败", getErrorMessage(error));
      setDeleteTarget(null);
    },
  });

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FESTIVAL_FORM);
    setFormError("");
    setDialogOpen(true);
  };

  const openEdit = (festival: CouponFestivalVO) => {
    setEditing(festival);
    setForm(toFestivalForm(festival));
    setFormError("");
    setDialogOpen(true);
  };

  const submit = () => {
    const name = form.name.trim();
    if (!name) {
      setFormError("请输入节日名称");
      return;
    }
    if (!form.startDate || !form.endDate) {
      setFormError("请选择开始日期和结束日期");
      return;
    }
    const start = parseMonthDay(form.startDate);
    const end = parseMonthDay(form.endDate);
    if (
      !Number.isInteger(start.month) ||
      !Number.isInteger(start.day) ||
      !Number.isInteger(end.month) ||
      !Number.isInteger(end.day) ||
      start.month < 1 ||
      start.month > 12 ||
      end.month < 1 ||
      end.month > 12 ||
      start.day < 1 ||
      start.day > 31 ||
      end.day < 1 ||
      end.day > 31
    ) {
      setFormError("请选择合法的开始和结束日期");
      return;
    }
    setFormError("");
    saveMutation.mutate({
      name,
      startMonth: start.month,
      startDay: start.day,
      endMonth: end.month,
      endDay: end.day,
    });
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-pink-50 to-rose-50 text-rose-500 dark:from-rose-400/15 dark:to-pink-400/10">
            <CalendarHeart className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-[15px] font-semibold">节日有效期</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              节日按每年固定月日循环，优惠券可选择在节日期间生效。
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-primary/20 bg-primary/[0.06] px-4 py-2.5 text-sm font-medium text-primary transition-all duration-300 ease-[var(--ease-out-soft)] hover:bg-primary/10 hover:shadow-md hover:shadow-primary/10 active:scale-[0.985]"
        >
          <Plus className="h-4 w-4" />
          新增节日
        </button>
      </div>

      {festivalsQuery.isLoading ? (
        <div className="flex gap-2 px-6 pb-5">
          <Skeleton className="h-11 w-44 rounded-xl" />
          <Skeleton className="h-11 w-44 rounded-xl" />
        </div>
      ) : festivals.length === 0 ? (
        <div className="px-6 pb-5">
          <p className="rounded-xl border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
            还没有节日，先新增春节、情人节等常用节日。
          </p>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2.5 px-6 pb-5">
          {festivals.map((festival) => (
            <div
              key={festival.id}
              className="group flex items-center gap-2 rounded-xl border border-border/60 bg-muted/30 px-4 py-2.5 transition-all duration-300 ease-[var(--ease-out-soft)] hover:border-primary/25 hover:bg-primary/[0.04]"
            >
              <div>
                <span className="text-sm font-medium">{festival.name}</span>
                <span className="ml-2 text-xs text-muted-foreground">
                  {festival.dateRangeLabel}
                </span>
              </div>
              <div className="ml-1 flex items-center gap-0.5 opacity-0 transition-opacity duration-300 group-hover:opacity-100 focus-within:opacity-100">
                <button
                  type="button"
                  className="cursor-pointer rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                  aria-label={`编辑${festival.name}`}
                  onClick={() => openEdit(festival)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  className="cursor-pointer rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label={`删除${festival.name}`}
                  disabled={deleteMutation.isPending}
                  onClick={() => setDeleteTarget(festival)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (saveMutation.isPending) return;
          setDialogOpen(open);
          if (!open) setFormError("");
        }}
        title={editing ? "编辑节日" : "新增节日"}
        description="按每年固定月日循环，跨年节日可设置结束月份小于开始月份。"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setDialogOpen(false)}
              disabled={saveMutation.isPending}
            >
              取消
            </Button>
            <Button onClick={submit} loading={saveMutation.isPending}>
              {editing ? "保存修改" : "创建节日"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="festival-name">节日名称</Label>
            <Input
              id="festival-name"
              data-autofocus
              value={form.name}
              maxLength={50}
              placeholder="例如：春节"
              onChange={(event) =>
                setForm((current) => ({ ...current, name: event.target.value }))
              }
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="festival-start-date">开始日期</Label>
              <DatePicker
                id="festival-start-date"
                monthDayOnly
                value={form.startDate}
                placeholder="选择开始日期"
                onChange={(startDate) =>
                  setForm((current) => ({ ...current, startDate }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="festival-end-date">结束日期</Label>
              <DatePicker
                id="festival-end-date"
                monthDayOnly
                value={form.endDate}
                placeholder="选择结束日期"
                onChange={(endDate) =>
                  setForm((current) => ({ ...current, endDate }))
                }
              />
            </div>
          </div>
          {formError ? (
            <p className="rounded-lg border border-destructive/30 bg-destructive/[0.06] px-3 py-2 text-xs text-destructive">
              {formError}
            </p>
          ) : null}
        </div>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (deleteMutation.isPending) return;
          if (!open) setDeleteTarget(null);
        }}
        title="删除节日"
        description="删除后不可恢复，请确认是否继续。"
        size="sm"
        icon={
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <Trash2 className="h-5 w-5" />
          </span>
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={deleteMutation.isPending}
            >
              取消
            </Button>
            <Button
              variant="destructive"
              loading={deleteMutation.isPending}
              onClick={() => {
                if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
              }}
            >
              确认删除
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="rounded-xl border border-destructive/20 bg-destructive/[0.05] px-4 py-3">
            <p className="text-sm font-semibold">{deleteTarget?.name}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {deleteTarget?.dateRangeLabel}
            </p>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            删除后，该节日将不再出现在优惠券的有效期选择中。已被优惠券使用的节日无法删除。
          </p>
        </div>
      </Dialog>
    </section>
  );
}
