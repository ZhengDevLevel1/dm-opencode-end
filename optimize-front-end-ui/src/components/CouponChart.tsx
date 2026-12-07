import { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { motion } from 'framer-motion';
import { Coupon } from '../types';

interface CouponChartProps {
  coupons: Coupon[];
}

const COLORS = ['#3b82f6', '#06b6d4', '#10b981', '#f59e0b'];

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl bg-white px-4 py-3 shadow-xl border border-gray-100">
      <p className="text-sm font-semibold text-gray-800 mb-1.5">{label}</p>
      {payload.map((entry: any, i: number) => (
        <div key={i} className="flex items-center gap-2 text-xs text-gray-600 py-0.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
          <span>{entry.name}：</span>
          <span className="font-bold text-gray-900">{entry.value}</span>
        </div>
      ))}
    </div>
  );
};

export default function CouponChart({ coupons }: CouponChartProps) {
  const barData = useMemo(() => {
    return coupons.map(c => ({
      name: c.name.length > 6 ? c.name.substring(0, 6) + '…' : c.name,
      发放: c.issued,
      领取: c.claimed,
      使用: c.used,
      过期: c.expired,
    }));
  }, [coupons]);

  const pieData = useMemo(() => {
    const totalIssued = coupons.reduce((s, c) => s + c.issued, 0);
    const totalClaimed = coupons.reduce((s, c) => s + c.claimed, 0);
    const totalUsed = coupons.reduce((s, c) => s + c.used, 0);
    const totalExpired = coupons.reduce((s, c) => s + c.expired, 0);
    return [
      { name: '已发放（未领取）', value: Math.max(totalIssued - totalClaimed, 0) },
      { name: '已领取（未使用）', value: Math.max(totalClaimed - totalUsed - totalExpired, 0) },
      { name: '已使用', value: totalUsed },
      { name: '已过期', value: totalExpired },
    ].filter(d => d.value > 0);
  }, [coupons]);

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.4 }}
      className="mb-6 overflow-hidden"
    >
      <div className="rounded-2xl bg-white border border-gray-100 shadow-sm overflow-hidden">
        {/* Header accent */}
        <div className="h-1 bg-gradient-to-r from-violet-400 via-purple-500 to-fuchsia-500" />

        <div className="p-6">
          <div className="mb-6">
            <h3 className="text-lg font-bold text-gray-900">📊 总览统计图</h3>
            <p className="text-sm text-gray-500 mt-0.5">所有优惠券发放与使用情况一览对比</p>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {/* Bar chart — takes 2/3 */}
            <div className="xl:col-span-2">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">各券数量对比</p>
              <div className="h-[320px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData} margin={{ top: 5, right: 10, left: -15, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      dy={8}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
                      allowDecimals={false}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend
                      iconType="circle"
                      iconSize={8}
                      wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }}
                    />
                    <Bar dataKey="发放" fill="#3b82f6" radius={[6, 6, 0, 0]} maxBarSize={36} />
                    <Bar dataKey="领取" fill="#06b6d4" radius={[6, 6, 0, 0]} maxBarSize={36} />
                    <Bar dataKey="使用" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={36} />
                    <Bar dataKey="过期" fill="#f59e0b" radius={[6, 6, 0, 0]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Pie chart — takes 1/3 */}
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">总量分布</p>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={90}
                      dataKey="value"
                      paddingAngle={3}
                      strokeWidth={0}
                    >
                      {pieData.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              {/* Legend */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-2">
                {pieData.map((d, i) => (
                  <div key={d.name} className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                    <span className="text-[11px] text-gray-500 truncate">{d.name}</span>
                    <span className="text-[11px] font-bold text-gray-700 ml-auto">{d.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
