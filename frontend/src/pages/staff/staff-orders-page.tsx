import { useIsFetching } from "@tanstack/react-query";
import { ClipboardList, Loader2 } from "lucide-react";
import { OrderFulfillmentPanel } from "@/components/domain/order-fulfillment-panel";
import { queryKeys } from "@/lib/query-keys";

export function StaffOrdersPage() {
  const fetching = useIsFetching({ queryKey: queryKeys.staffOrdersRoot });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">履约工作台</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            接单、推进备花与配送节点，处理取消与售后。列表每 30 秒自动刷新。
          </p>
        </div>
        <div className="flex items-center gap-2">
          {fetching > 0 ? (
            <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" />
              同步中
            </span>
          ) : null}
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[10px] font-medium"
            style={{
              color: "var(--workspace-accent)",
              backgroundColor: "color-mix(in oklab, var(--workspace-accent) 10%, transparent)",
            }}
          >
            <ClipboardList className="h-3 w-3" />
            店员端 · 接单备花
          </span>
        </div>
      </div>

      <OrderFulfillmentPanel />

      <p className="text-[11px] text-muted-foreground">
        待接单为已支付订单；订单状态以服务端为准，操作冲突时会自动刷新。
      </p>
    </div>
  );
}
