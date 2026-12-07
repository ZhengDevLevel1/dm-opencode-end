import { Clock, Trash2, Users, Send, CheckCircle, Ticket } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { CouponDistribution } from '../types';

interface CouponCardProps {
  coupon: CouponDistribution;
  onDelete: (id: string) => void;
  showChart: boolean;
}

export default function CouponCard({ coupon, onDelete, showChart }: CouponCardProps) {

  const chartData = [
    { name: '覆盖', value: coupon.coveredUsers, color: '#3b82f6' },
    { name: '已发', value: coupon.issued, color: '#f59e0b' },
    { name: '已领', value: coupon.claimed, color: '#10b981' },
    { name: '已用', value: coupon.used, color: '#a855f7' },
  ];

  return (
    <div className="group relative overflow-hidden rounded-2xl bg-white border border-slate-100 shadow-sm transition-all duration-300 hover:shadow-xl hover:shadow-blue-100/50 hover:-translate-y-1">
      {/* Top accent bar */}
      <div className="h-1 w-full bg-gradient-to-r from-blue-500 via-cyan-400 to-teal-400" />
      
      {/* Card Content */}
      <div className="p-5">
        {/* Header */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="flex-shrink-0 mt-0.5 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-50 to-cyan-50 text-blue-500">
              <Ticket className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold text-slate-800 truncate text-[15px] leading-tight">{coupon.name}</h3>
              <p className="text-xs text-slate-400 mt-1 truncate">{coupon.description}</p>
            </div>
          </div>
          <span className="flex-shrink-0 ml-2 inline-flex items-center rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-600 ring-1 ring-inset ring-blue-100">
            {coupon.targetGroup}
          </span>
        </div>

        {/* Amount Section */}
        <div className="flex items-end justify-between mt-4 mb-4 pb-4 border-b border-dashed border-slate-100">
          <div>
            <div className="flex items-baseline gap-0.5">
              <span className="text-sm font-medium text-rose-500">¥</span>
              <span className="text-3xl font-extrabold bg-gradient-to-r from-rose-500 to-pink-500 bg-clip-text text-transparent tracking-tight">
                {coupon.amount.toFixed(2)}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {coupon.minSpend > 0 ? `满 ¥${coupon.minSpend.toFixed(2)} 可用` : '无门槛'}
            </p>
          </div>
          <div className="text-right space-y-1">
            <p className="text-xs text-slate-400">
              <span className="text-slate-500">领取窗口</span> {coupon.claimWindow}
            </p>
            <p className="text-xs text-slate-400">
              总量 {coupon.totalQuantity} 张 · 每人限领 {coupon.perPersonLimit} 张
            </p>
            <p className="text-xs text-slate-400">
              创建人 {coupon.creator}
            </p>
          </div>
        </div>

        {/* Stats Section: Toggle between grid and chart */}
        <div className="h-32 mb-4">
          {showChart ? (
            <div className="h-full w-full py-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                  <XAxis 
                    dataKey="name" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                  />
                  <Tooltip 
                    cursor={{ fill: '#f8fafc' }}
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', fontSize: '12px' }}
                  />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]} barSize={24}>
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2 pt-2">
              {[
                { label: '覆盖用户', value: coupon.coveredUsers, icon: <Users className="h-3 w-3" />, color: 'text-blue-500 bg-blue-50' },
                { label: '已发', value: coupon.issued, icon: <Send className="h-3 w-3" />, color: 'text-amber-500 bg-amber-50' },
                { label: '已领', value: coupon.claimed, icon: <CheckCircle className="h-3 w-3" />, color: 'text-emerald-500 bg-emerald-50' },
                { label: '已用', value: coupon.used, icon: <Ticket className="h-3 w-3" />, color: 'text-purple-500 bg-purple-50' },
              ].map((stat) => (
                <div key={stat.label} className="flex flex-col items-center rounded-xl bg-slate-50/80 py-2.5 px-1 transition-colors hover:bg-slate-100/80">
                  <div className={`flex items-center justify-center h-6 w-6 rounded-lg ${stat.color} mb-1`}>
                    {stat.icon}
                  </div>
                  <span className="text-lg font-bold text-slate-700">{stat.value}</span>
                  <span className="text-[10px] text-slate-400 font-medium">{stat.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Clock className="h-3.5 w-3.5" />
            <span>{coupon.createdAt} 发放</span>
          </div>
        </div>

        {/* Note */}
        {coupon.note && (
          <div className="mt-3 rounded-lg bg-amber-50/60 border border-amber-100 px-3 py-2">
            <p className="text-xs text-amber-700 leading-relaxed">
              <span className="font-medium">备注：</span>{coupon.note}
            </p>
          </div>
        )}

        {/* Delete button */}
        <div className="mt-4 pt-3 border-t border-slate-50 flex justify-end">
          <button
            onClick={() => onDelete(coupon.id)}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-400 transition-all duration-200 hover:text-red-500 hover:bg-red-50 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            删除发放
          </button>
        </div>
      </div>

      {/* Ticket cutouts */}
      <div className="absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 h-5 w-5 rounded-full bg-slate-50/80 border border-slate-100 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
      <div className="absolute right-0 top-1/2 translate-x-1/2 -translate-y-1/2 h-5 w-5 rounded-full bg-slate-50/80 border border-slate-100 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
    </div>
  );
}
