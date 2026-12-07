import { Coupon } from '../types';
import { Calendar, Edit3, Pause, Play, Ticket, Tag } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface CouponCardProps {
  coupon: Coupon;
  index: number;
  showVisualStats: boolean;
  globalMax: number;
  onEdit: (coupon: Coupon) => void;
  onToggle: (coupon: Coupon) => void;
}

const barConfig = [
  { key: 'issued',  label: '发放', dotColor: 'bg-blue-500',    barColor: 'from-blue-400 to-blue-500',       bgColor: 'bg-blue-50' },
  { key: 'claimed', label: '领取', dotColor: 'bg-cyan-500',    barColor: 'from-cyan-400 to-cyan-500',       bgColor: 'bg-cyan-50' },
  { key: 'used',    label: '使用', dotColor: 'bg-emerald-500', barColor: 'from-emerald-400 to-emerald-500', bgColor: 'bg-emerald-50' },
  { key: 'expired', label: '过期', dotColor: 'bg-amber-500',   barColor: 'from-amber-400 to-orange-500',    bgColor: 'bg-amber-50' },
] as const;

export default function CouponCard({ coupon, index, showVisualStats, globalMax, onEdit, onToggle }: CouponCardProps) {
  const claimRate = coupon.issued > 0 ? ((coupon.claimed / coupon.issued) * 100).toFixed(1) : '0.0';
  const useRate = coupon.issued > 0 ? ((coupon.used / coupon.issued) * 100).toFixed(1) : '0.0';
  const isActive = coupon.status === '启用';

  const getValue = (key: 'issued' | 'claimed' | 'used' | 'expired') => coupon[key];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.05 }}
      className={`group relative overflow-hidden rounded-2xl bg-white border transition-all duration-300 hover:-translate-y-1 ${
        isActive
          ? 'border-gray-100 shadow-sm hover:shadow-xl hover:shadow-blue-100/40'
          : 'border-gray-200 shadow-sm opacity-75 hover:opacity-100'
      }`}
    >
      {/* Top accent stripe */}
      <div className={`h-1 ${isActive ? 'bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-500' : 'bg-gray-300'}`} />

      <div className="p-5">
        {/* Header */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${
              isActive
                ? 'bg-gradient-to-br from-cyan-50 to-blue-50 text-blue-500'
                : 'bg-gray-100 text-gray-400'
            }`}>
              <Ticket className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 text-[15px] leading-tight">{coupon.name}</h3>
              <div className="flex items-center gap-1.5 mt-0.5">
                <Tag className="w-3 h-3 text-gray-400" />
                <span className="text-xs text-gray-500">{coupon.scope}</span>
              </div>
            </div>
          </div>
          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
            isActive
              ? 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200'
              : 'bg-gray-100 text-gray-500 ring-1 ring-gray-200'
          }`}>
            {coupon.status}
          </span>
        </div>

        {/* Amount */}
        <div className="mb-4 flex items-baseline justify-between">
          <div>
            <span className={`text-3xl font-black tracking-tight ${
              isActive ? 'text-transparent bg-clip-text bg-gradient-to-r from-rose-500 to-pink-500' : 'text-gray-400'
            }`}>
              ¥{coupon.amount.toFixed(2)}
            </span>
            <span className="text-sm text-gray-500 ml-3">
              {coupon.threshold > 0 ? `满 ¥${coupon.threshold.toFixed(2)} 可用` : '无门槛'}
            </span>
          </div>
        </div>

        {/* Product scope */}
        <p className="text-xs text-gray-500 mb-3 line-clamp-1">{coupon.applicableProducts}</p>

        {/* Time */}
        <div className="flex items-center gap-2 text-xs text-gray-500 mb-4">
          <Calendar className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
          <span>
            {coupon.holidayName
              ? `${coupon.holidayName} (${coupon.startTime} 至 ${coupon.endTime})`
              : `${coupon.startTime} 至 ${coupon.endTime}`
            }
          </span>
        </div>

        {/* Stats area — toggle between visual / numeric */}
        <div className="rounded-xl bg-gradient-to-br from-gray-50 to-slate-50 p-3.5 mb-4 border border-gray-100/80 overflow-hidden">
          <AnimatePresence mode="wait">
            {showVisualStats ? (
              /* ===== VISUAL: Horizontal bars with global scale ===== */
              <motion.div
                key="visual"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
                className="space-y-2.5"
              >
                {barConfig.map((cfg, i) => {
                  const val = getValue(cfg.key);
                  const pct = globalMax > 0 ? (val / globalMax) * 100 : 0;
                  // guarantee at least 6% width so a tiny sliver is visible even for 0
                  const displayPct = val > 0 ? Math.max(pct, 6) : 0;

                  return (
                    <div key={cfg.key} className="flex items-center gap-2.5">
                      {/* Label */}
                      <div className="flex items-center gap-1.5 w-10 shrink-0">
                        <span className={`h-2 w-2 rounded-full ${cfg.dotColor} shrink-0`} />
                        <span className="text-[11px] font-medium text-gray-500">{cfg.label}</span>
                      </div>

                      {/* Bar track */}
                      <div className={`relative flex-1 h-6 rounded-lg ${cfg.bgColor} overflow-hidden`}>
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${displayPct}%` }}
                          transition={{ duration: 0.5, delay: i * 0.08, ease: 'easeOut' }}
                          className={`absolute inset-y-0 left-0 rounded-lg bg-gradient-to-r ${cfg.barColor}`}
                        />
                        {/* Value label inside or outside the bar */}
                        <span className={`absolute inset-y-0 flex items-center text-[11px] font-bold ${
                          displayPct > 25 ? 'left-2 text-white' : 'left-2 text-gray-600'
                        }`}
                          style={displayPct <= 25 ? { left: `calc(${displayPct}% + 6px)` } : undefined}
                        >
                          {val}
                        </span>
                      </div>
                    </div>
                  );
                })}

                {/* Rate bars */}
                <div className="pt-2 mt-1 border-t border-gray-200/60 grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] text-gray-400">领取率</span>
                      <span className="text-[11px] font-bold text-cyan-600">{claimRate}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-white overflow-hidden ring-1 ring-gray-100">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.max(parseFloat(claimRate), 0)}%` }}
                        transition={{ duration: 0.6, delay: 0.3 }}
                        className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-500"
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] text-gray-400">使用率</span>
                      <span className="text-[11px] font-bold text-emerald-600">{useRate}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-white overflow-hidden ring-1 ring-gray-100">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.max(parseFloat(useRate), 0)}%` }}
                        transition={{ duration: 0.6, delay: 0.35 }}
                        className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500"
                      />
                    </div>
                  </div>
                </div>
              </motion.div>
            ) : (
              /* ===== NUMERIC: Original text stats ===== */
              <motion.div
                key="numeric"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
              >
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div>
                    <p className="text-[11px] text-gray-400 mb-0.5">发放</p>
                    <p className="text-sm font-bold text-gray-700">{coupon.issued}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-gray-400 mb-0.5">领取</p>
                    <p className="text-sm font-bold text-gray-700">{coupon.claimed}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-gray-400 mb-0.5">使用</p>
                    <p className="text-sm font-bold text-gray-700">{coupon.used}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-gray-400 mb-0.5">过期</p>
                    <p className="text-sm font-bold text-gray-700">{coupon.expired}</p>
                  </div>
                </div>
                <div className="mt-2.5 pt-2.5 border-t border-gray-200/60 flex items-center justify-between text-[11px]">
                  <span className="text-gray-400">
                    领取率 <span className="font-semibold text-gray-600">{claimRate}%</span>
                  </span>
                  <span className="text-gray-400">
                    使用率 <span className="font-semibold text-gray-600">{useRate}%</span>
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2">
          <button
            onClick={() => onEdit(coupon)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium text-gray-600 bg-white border border-gray-200 hover:bg-gray-50 hover:border-gray-300 hover:text-gray-800 transition-all duration-200 shadow-sm"
          >
            <Edit3 className="w-3.5 h-3.5" />
            编辑
          </button>
          <button
            onClick={() => onToggle(coupon)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 shadow-sm ${
              isActive
                ? 'text-amber-600 bg-amber-50 border border-amber-200 hover:bg-amber-100'
                : 'text-emerald-600 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            {isActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isActive ? '停用' : '启用'}
          </button>
        </div>
      </div>
    </motion.div>
  );
}
