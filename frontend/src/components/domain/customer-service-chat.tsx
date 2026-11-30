import { CustomerServiceThread } from "@/components/domain/customer-service-thread";
import { Dialog } from "@/components/ui/dialog";
import type { ServiceContextRequest } from "@/types/api";

interface CustomerServiceChatProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  context?: ServiceContextRequest | null;
}

export function CustomerServiceChat({
  open,
  onOpenChange,
  context,
}: CustomerServiceChatProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="在线客服"
      description="商品或订单信息会自动发送给客服，客服回复会保存在这里。"
      size="lg"
      className="sm:max-w-2xl"
    >
      <CustomerServiceThread
        context={context}
        autoFocus
        className="h-[min(68vh,560px)]"
      />
    </Dialog>
  );
}
