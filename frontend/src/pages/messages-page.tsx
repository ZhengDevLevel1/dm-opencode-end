import { Link } from "react-router-dom";
import { Headset, MessageCircle, ReceiptText, Sparkles } from "lucide-react";
import { CustomerServiceThread } from "@/components/domain/customer-service-thread";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function MessagesPage() {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">我的消息</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            客服回复与商品、订单咨询记录会保存在这里。
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link to="/orders">
            <ReceiptText className="h-3.5 w-3.5" />
            我的订单
          </Link>
        </Button>
      </div>

      <div className="grid min-h-0 gap-4 lg:h-[calc(100dvh-10rem)] lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="ui-card hidden min-h-0 flex-col overflow-hidden lg:flex">
          <div className="border-b border-border/60 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <MessageCircle className="h-4 w-4 text-primary" />
              消息
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">客服会话与咨询记录</p>
          </div>

          <div className="p-2">
            <div className="flex items-start gap-3 rounded-lg bg-primary/10 px-3 py-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
                <Headset className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium">在线客服</span>
                  <Badge variant="outline" className="shrink-0 text-[10px]">
                    客服
                  </Badge>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                  商品与订单咨询
                </p>
                <p className="mt-1 text-[10px] text-muted-foreground/80">
                  回复会保存在这里
                </p>
              </div>
            </div>
          </div>

          <div className="mt-auto space-y-2 border-t border-border/60 p-4 text-[11px] text-muted-foreground">
            <p className="flex items-start gap-1.5">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              从商品或订单页发起咨询，会自动带上详情。
            </p>
            <p>营业时间外留言，客服会在营业后尽快回复。</p>
          </div>
        </aside>

        <section className="ui-card flex min-h-[520px] min-w-0 flex-col overflow-hidden lg:h-full">
          <header className="flex items-center gap-3 border-b border-border/60 px-4 py-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
              <Headset className="h-[18px] w-[18px]" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">在线客服</p>
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                咨询商品或订单时会自动附上对应信息
              </p>
            </div>
            <Badge variant="outline" className="shrink-0 text-[10px]">
              客服会话
            </Badge>
          </header>

          <CustomerServiceThread
            padded
            className="min-h-0 flex-1"
            emptyTitle="还没有咨询记录"
            emptyDescription="从商品或订单页联系客服后，对话会显示在这里。"
            showScrollControls
            allowClear
          />
        </section>
      </div>
    </div>
  );
}
