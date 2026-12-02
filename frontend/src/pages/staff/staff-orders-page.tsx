import { useIsFetching } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { OrderFulfillmentPanel } from "@/components/domain/order-fulfillment-panel";
import { Badge } from "@/components/ui/badge";

export function StaffOrdersPage() {
  const fetching = useIsFetching({ queryKey: ["staff", "orders"] });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">订单履约</h1>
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
          <Badge variant="secondary">STAFF 工作台</Badge>
        </div>
      </div>

      <OrderFulfillmentPanel />

      <p className="text-[11px] text-muted-foreground">
        待接单为已支付订单；订单状态以服务端为准，操作冲突时会自动刷新。
      </p>
    </div>
  );
}
