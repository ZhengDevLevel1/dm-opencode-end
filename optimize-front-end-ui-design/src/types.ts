export interface CouponDistribution {
  id: string;
  name: string;
  description: string;
  scope: string;
  targetGroup: string;
  amount: number;
  minSpend: number;
  claimWindow: string;
  totalQuantity: number;
  perPersonLimit: number;
  creator: string;
  coveredUsers: number;
  issued: number;
  claimed: number;
  used: number;
  createdAt: string;
  note?: string;
}
