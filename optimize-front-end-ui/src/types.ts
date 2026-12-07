export interface Coupon {
  id: string;
  name: string;
  scope: '全场可用' | '指定商品';
  status: '启用' | '停用';
  amount: number;
  threshold: number;
  applicableProducts: string;
  startTime: string;
  endTime: string;
  holidayName?: string;
  issued: number;
  claimed: number;
  used: number;
  expired: number;
  validityType: '固定时间' | '节日有效期';
}

export interface Holiday {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
}
