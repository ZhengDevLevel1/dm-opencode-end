import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { MessageSquareText, Send } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getErrorMessage } from "@/lib/api-client";
import { feedbackService } from "@/lib/services";
import { toast } from "@/stores/toast";

const MAX_CONTENT = 1000;
const MAX_CONTACT = 100;

interface FeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function FeedbackDialog({ open, onOpenChange }: FeedbackDialogProps) {
  const [content, setContent] = useState("");
  const [contact, setContact] = useState("");

  useEffect(() => {
    if (!open) {
      setContent("");
      setContact("");
    }
  }, [open]);

  const mutation = useMutation({
    mutationFn: feedbackService.submit,
    onSuccess: () => {
      toast.success("反馈已提交", "感谢您的建议，我们会认真查看。");
      setContent("");
      setContact("");
      onOpenChange(false);
    },
    onError: (error) => toast.error("反馈提交失败", getErrorMessage(error)),
  });

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) {
      toast.error("请填写反馈内容", "告诉我们您的意见或遇到的问题。");
      return;
    }
    mutation.mutate({
      content: trimmed,
      contact: contact.trim() || undefined,
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && mutation.isPending) return;
        onOpenChange(next);
      }}
      title="意见反馈"
      description="您的建议会直接送达管理端，帮助我们持续改进花礼体验。"
      icon={<MessageSquareText className="h-5 w-5" />}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={mutation.isPending}
          >
            取消
          </Button>
          <Button type="submit" form="feedback-form" disabled={mutation.isPending}>
            <Send className="h-4 w-4" />
            {mutation.isPending ? "提交中..." : "提交反馈"}
          </Button>
        </>
      }
    >
      <form id="feedback-form" className="space-y-4" noValidate onSubmit={handleSubmit}>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="feedback-content">
              反馈内容 <span className="text-destructive">*</span>
            </Label>
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {content.length}/{MAX_CONTENT}
            </span>
          </div>
          <Textarea
            id="feedback-content"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            maxLength={MAX_CONTENT}
            rows={5}
            placeholder="请描述您的建议、遇到的问题或希望改进的地方..."
            data-autofocus
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="feedback-contact">联系方式（选填）</Label>
          <Input
            id="feedback-contact"
            value={contact}
            onChange={(event) => setContact(event.target.value)}
            maxLength={MAX_CONTACT}
            placeholder="手机号或邮箱，方便我们回复您"
          />
          <p className="text-[11px] text-muted-foreground">
            我们会严格保护您的联系方式，仅用于反馈回访。
          </p>
        </div>
      </form>
    </Dialog>
  );
}
