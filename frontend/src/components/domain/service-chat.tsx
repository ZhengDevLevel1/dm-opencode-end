import { useState } from "react";
import { Flower2, Package } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ChatImagePreview } from "@/components/domain/chat-image-preview";
import { MarkdownMessage } from "@/components/domain/markdown-message";
import { ProductImage } from "@/components/domain/product-image";
import { UserAvatar } from "@/components/domain/user-avatar";
import { cn } from "@/lib/cn";
import { formatCurrency, formatDateTime, formatRelative, shortOrderNo } from "@/lib/format";
import { resolveImageUrl } from "@/lib/image";
import type { ServiceContext, ServiceMessage } from "@/types/api";

interface ServiceContextCardProps {
  context: ServiceContext;
  compact?: boolean;
}

export function ServiceContextCard({ context, compact }: ServiceContextCardProps) {
  if (context.type === "PRODUCT") {
    return (
      <div
        className={cn(
          "motion-bubble-in overflow-hidden rounded-xl border border-border/70 bg-card",
          compact ? "p-2.5" : "p-3",
        )}
      >
        <div className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
          <Flower2 className="h-3.5 w-3.5" />
          商品咨询
        </div>
        <div className="mt-2 flex gap-3">
          <ProductImage
            src={context.imageUrl}
            alt={context.name}
            seed={context.name}
            className="h-16 w-16 shrink-0 rounded-lg"
            iconClassName="h-5 w-5"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="line-clamp-2 text-sm font-medium text-foreground">
              {context.name}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
              {context.category ? <span>{context.category}</span> : null}
              {context.specName ? <span>· {context.specName}</span> : null}
              {context.wrapName ? <span>· {context.wrapName}</span> : null}
              {context.quantity ? <span>× {context.quantity}</span> : null}
            </div>
            {context.price != null ? (
              <p className="text-sm font-semibold text-primary">
                {formatCurrency(context.price)}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "motion-bubble-in overflow-hidden rounded-xl border border-border/70 bg-card",
        compact ? "p-2.5" : "p-3",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
          <Package className="h-3.5 w-3.5" />
          订单咨询
        </div>
        {context.statusLabel ? (
          <Badge variant="outline" className="text-[10px]">
            {context.statusLabel}
          </Badge>
        ) : null}
      </div>
      <div className="mt-2 space-y-1">
        <p className="text-sm font-medium text-foreground">
          订单 {shortOrderNo(context.orderNo)}
        </p>
        <p className="text-[11px] text-muted-foreground">
          {context.receiverName}
          {context.receiverPhone ? ` · ${context.receiverPhone}` : ""}
        </p>
        {context.receiverAddress ? (
          <p className="line-clamp-2 text-[11px] text-muted-foreground">
            {context.receiverAddress}
          </p>
        ) : null}
        <div className="space-y-1 border-t border-border/60 pt-2">
          {context.items.slice(0, 3).map((item, index) => (
            <div key={`${item.productId}-${index}`} className="flex gap-2">
              <ProductImage
                src={item.productImage}
                alt={item.productName}
                seed={item.productName}
                className="h-9 w-9 shrink-0 rounded-md"
                iconClassName="h-3.5 w-3.5"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs text-foreground">{item.productName}</p>
                <p className="text-[10px] text-muted-foreground">
                  {[item.specName, item.wrapName].filter(Boolean).join(" · ")}
                  {item.specName || item.wrapName ? " · " : ""}× {item.quantity}
                </p>
              </div>
            </div>
          ))}
          {context.items.length > 3 ? (
            <p className="text-[10px] text-muted-foreground">
              另有 {context.items.length - 3} 件商品
            </p>
          ) : null}
        </div>
        <div className="flex items-center justify-between border-t border-border/60 pt-2 text-[11px]">
          <span className="text-muted-foreground">
            {context.deliveryAt ? `预计 ${formatDateTime(context.deliveryAt)}` : "待确认配送时间"}
          </span>
          {context.payAmount != null ? (
            <span className="font-semibold text-primary">
              {formatCurrency(context.payAmount)}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

interface ServiceMessageBubbleProps {
  message: ServiceMessage;
  ownRole: "CUSTOMER" | "STAFF";
}

export function ServiceMessageBubble({ message, ownRole }: ServiceMessageBubbleProps) {
  const mine = message.senderRole === ownRole;
  const imageUrl = resolveImageUrl(message.imageUrl);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  return (
    <div className={cn("motion-bubble-in flex gap-2", mine ? "justify-end" : "justify-start")}>
      {!mine ? (
        <UserAvatar name={message.senderName} size="sm" className="mt-1" />
      ) : null}
      <div className={cn("flex max-w-[86%] flex-col gap-1", mine && "items-end")}>
        {!mine ? (
          <p className="px-1 text-[10px] font-medium text-muted-foreground">
            {message.senderName}
          </p>
        ) : null}
        {message.context ? (
          <div className="w-full min-w-[220px]">
            <ServiceContextCard context={message.context} compact />
          </div>
        ) : null}
        {imageUrl ? (
          <button
            type="button"
            onClick={() => setPreviewUrl(imageUrl)}
            className={cn(
              "motion-pop block cursor-zoom-in overflow-hidden rounded-2xl border border-border/60 transition-transform duration-300 hover:scale-[1.01] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
              mine ? "rounded-br-md" : "rounded-bl-md",
            )}
            title="查看大图"
            aria-label="查看聊天图片"
          >
            <img
              src={imageUrl}
              alt="聊天图片"
              className="max-h-56 w-auto max-w-[240px] object-cover"
              loading="lazy"
            />
          </button>
        ) : null}
        {previewUrl ? (
          <ChatImagePreview
            open
            imageUrl={previewUrl}
            onOpenChange={(next) => {
              if (!next) setPreviewUrl(null);
            }}
          />
        ) : null}
        {message.content ? (
          <div
            className={cn(
              "rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-sm",
              mine
                ? "rounded-br-md bg-primary text-primary-foreground"
                : "rounded-bl-md bg-muted/70 text-foreground",
            )}
          >
            <MarkdownMessage content={message.content} />
          </div>
        ) : null}
        <p className="px-1 text-[10px] text-muted-foreground/80">
          {formatRelative(message.createdAt)}
        </p>
      </div>
    </div>
  );
}


