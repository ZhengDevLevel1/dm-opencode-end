import { toDate } from "@/lib/format";
import type { ServiceConversation } from "@/types/api";

export interface ServiceConversationGroup {
  label: string;
  items: ServiceConversation[];
}

export function groupServiceConversations(
  conversations: ServiceConversation[],
): ServiceConversationGroup[] {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const day = 24 * 60 * 60 * 1000;
  const groups: ServiceConversationGroup[] = [
    { label: "今天", items: [] },
    { label: "昨天", items: [] },
    { label: "近 7 天", items: [] },
    { label: "近 30 天", items: [] },
  ];
  const older = new Map<string, ServiceConversationGroup>();

  for (const conversation of conversations) {
    const date = toDate(conversation.lastMessageAt) ?? toDate(conversation.createdAt);
    if (!date) {
      groups[3].items.push(conversation);
      continue;
    }
    const start = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    const diff = Math.floor((today - start) / day);
    if (diff <= 0) {
      groups[0].items.push(conversation);
    } else if (diff === 1) {
      groups[1].items.push(conversation);
    } else if (diff < 7) {
      groups[2].items.push(conversation);
    } else if (diff < 30) {
      groups[3].items.push(conversation);
    } else {
      const label = `${date.getFullYear()} 年 ${date.getMonth() + 1} 月`;
      const group = older.get(label) ?? { label, items: [] };
      group.items.push(conversation);
      older.set(label, group);
    }
  }

  return [...groups, ...older.values()].filter((group) => group.items.length > 0);
}
