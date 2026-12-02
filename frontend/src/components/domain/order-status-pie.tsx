import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { OrderStatus, OrderStatusVO } from "@/types/api";
import { orderStatusVariant } from "@/components/domain/status-badge";
import { Badge } from "@/components/ui/badge";

const statusPieColors: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "#fbbf24",
  PAID: "#38bdf8",
  FULFILLING: "#818cf8",
  COMPLETED: "#34d399",
  CANCELLED: "#cbd5e1",
  AFTER_SALE: "#fb923c",
  REFUNDED: "#fb7185",
};

const tooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 10,
  fontSize: 12,
  color: "var(--popover-foreground)",
  boxShadow: "0 8px 24px rgb(15 23 42 / 0.08)",
};

interface OrderStatusPieProps {
  data: OrderStatusVO[];
  total: number;
  onView?: (status: OrderStatus) => void;
  className?: string;
}

export function OrderStatusPie({
  data,
  total,
  onView,
  className,
}: OrderStatusPieProps) {
  const pieData = data.filter((item) => item.count > 0);

  return (
    <div
      className={cn(
        "grid items-center gap-3 sm:grid-cols-[190px_1fr]",
        className,
      )}
    >
      <div className="relative h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={pieData}
              dataKey="count"
              nameKey="statusLabel"
              innerRadius={46}
              outerRadius={78}
              paddingAngle={2}
              stroke="var(--card)"
              strokeWidth={2}
            >
              {pieData.map((item) => (
                <Cell key={item.status} fill={statusPieColors[item.status]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(value: number, name: string) => [
                `${formatNumber(value)} 笔`,
                name,
              ]}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-semibold tabular">
            {formatNumber(total)}
          </span>
          <span className="text-[10px] text-muted-foreground">笔订单</span>
        </div>
      </div>

      <div className="space-y-1">
        {data.map((item) => {
          const percent = total > 0 ? (item.count / total) * 100 : 0;
          return (
            <div
              key={item.status}
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/60"
            >
              <span
                aria-hidden
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: statusPieColors[item.status] }}
              />
              <Badge variant={orderStatusVariant[item.status]}>
                {item.statusLabel}
              </Badge>
              <span className="ml-auto text-[11px] text-muted-foreground tabular">
                {formatNumber(item.count)} 笔 · {percent.toFixed(1)}%
              </span>
              {onView ? (
                <button
                  type="button"
                  aria-label={`查看${item.statusLabel}订单`}
                  onClick={() => onView(item.status)}
                  className="cursor-pointer text-[10px] text-muted-foreground hover:text-primary"
                >
                  查看
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
