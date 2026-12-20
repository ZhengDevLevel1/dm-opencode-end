import { ClipboardList, Flower2, Gauge, type LucideIcon } from "lucide-react";
import type { WorkbenchKey } from "@/lib/workbench-memory";

export interface WorkspaceMeta {
  key: WorkbenchKey;
  label: string;
  badge: string;
  brandTitle: string;
  brandSubtitle: string;
  brandEnglish: string;
  description: string;
  icon: LucideIcon;
  contentClassName: string;
}

export const workspaceMeta: Record<WorkbenchKey, WorkspaceMeta> = {
  mall: {
    key: "mall",
    label: "花礼商城",
    badge: "顾客端",
    brandTitle: "花屿",
    brandSubtitle: "花礼商城",
    brandEnglish: "Floral Shop",
    description: "选花、下单与售后",
    icon: Flower2,
    contentClassName: "max-w-[1440px]",
  },
  staff: {
    key: "staff",
    label: "履约工作台",
    badge: "店员端",
    brandTitle: "花屿",
    brandSubtitle: "履约工作台",
    brandEnglish: "Fulfillment Desk",
    description: "接单、备花与配送",
    icon: ClipboardList,
    contentClassName: "max-w-[1600px]",
  },
  admin: {
    key: "admin",
    label: "经营管理台",
    badge: "管理端",
    brandTitle: "花屿",
    brandSubtitle: "经营管理台",
    brandEnglish: "Operations Console",
    description: "经营、商品与系统",
    icon: Gauge,
    contentClassName: "max-w-[1600px]",
  },
};

export function getWorkspaceMeta(key: WorkbenchKey): WorkspaceMeta {
  return workspaceMeta[key];
}
