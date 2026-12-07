import { useState } from 'react';
import { X, ChevronDown, Info, Sparkles } from 'lucide-react';

interface CreateModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function CreateModal({ isOpen, onClose }: CreateModalProps) {
  const [couponType, setCouponType] = useState('节日限定满299减50 · 固定时间 · 满¥299.00减¥50.00');
  const [title, setTitle] = useState('');
  const [targetGroup, setTargetGroup] = useState('全部用户');
  const [quantity, setQuantity] = useState('1');
  const [claimType, setClaimType] = useState('自定义时间（天 / 小时 / 分钟）');
  const [days, setDays] = useState('1');
  const [hours, setHours] = useState('0');
  const [minutes, setMinutes] = useState('0');
  const [note, setNote] = useState('');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
        onClick={onClose}
      />
      
      {/* Modal */}
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white shadow-2xl shadow-slate-900/20">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm rounded-t-3xl border-b border-slate-100 px-8 py-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 text-white shadow-lg shadow-blue-200">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-800">新建优惠券发放</h2>
                <p className="text-sm text-slate-400 mt-0.5">发放数量为所有用户共享的总库存，每人限领 1 张，领完即止</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="rounded-xl p-2 text-slate-400 transition-colors hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
        
        {/* Body */}
        <div className="px-8 py-6 space-y-6">
          {/* Coupon Select */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
              优惠券
            </label>
            <div className="relative">
              <select 
                value={couponType}
                onChange={(e) => setCouponType(e.target.value)}
                className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 pr-10 text-sm text-slate-700 transition-all focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50 outline-none cursor-pointer"
              >
                <option>{couponType}</option>
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            </div>
            <p className="text-xs text-slate-400 flex items-center gap-1">
              <Info className="h-3 w-3" />
              全场通用 · 有效期至 2027-01-05 10:50
            </p>
          </div>

          {/* Title */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
              发放标题（可选）
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：周年庆专享券"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-700 placeholder:text-slate-300 transition-all focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50 outline-none"
            />
          </div>

          {/* Target Group & Quantity */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                发放人群
              </label>
              <div className="relative">
                <select
                  value={targetGroup}
                  onChange={(e) => setTargetGroup(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 pr-10 text-sm text-slate-700 transition-all focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50 outline-none cursor-pointer"
                >
                  <option>全部用户</option>
                  <option>新用户</option>
                  <option>VIP用户</option>
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                发放总数量
              </label>
              <input
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                min="1"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-700 transition-all focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50 outline-none"
              />
              <p className="text-xs text-slate-400">所有用户共享该库存，每人限领 1 张，领完即止；上限为 1亿张。</p>
            </div>
          </div>

          {/* Claim Deadline */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
              领取截止
            </label>
            <div className="relative">
              <select
                value={claimType}
                onChange={(e) => setClaimType(e.target.value)}
                className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 pr-10 text-sm text-slate-700 transition-all focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50 outline-none cursor-pointer"
              >
                <option>{claimType}</option>
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            </div>
            <p className="text-xs text-slate-400 flex items-center gap-1">
              <Info className="h-3 w-3" />
              只会列出不超过该券有效期的领取时间。
            </p>
          </div>

          {/* Time Fields */}
          <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50/80 to-white p-5">
            <div className="grid grid-cols-3 gap-4">
              {[
                { label: '天', value: days, setter: setDays },
                { label: '小时', value: hours, setter: setHours },
                { label: '分钟', value: minutes, setter: setMinutes },
              ].map((field) => (
                <div key={field.label} className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-500">{field.label}</label>
                  <input
                    type="number"
                    value={field.value}
                    onChange={(e) => field.setter(e.target.value)}
                    min="0"
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-center text-sm font-semibold text-slate-700 transition-all focus:border-blue-400 focus:ring-4 focus:ring-blue-50 outline-none"
                  />
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-400">
              合计 {days} 天{parseInt(hours) > 0 ? ` ${hours} 小时` : ''}{parseInt(minutes) > 0 ? ` ${minutes} 分钟` : ''}，最长 30 天。
            </p>
          </div>

          {/* Note */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700">备注（可选）</label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="例如：每日到店顾客专享，领取后 7 天内有效。"
              rows={3}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-700 placeholder:text-slate-300 transition-all focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50 outline-none resize-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-white/95 backdrop-blur-sm rounded-b-3xl border-t border-slate-100 px-8 py-5 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="rounded-xl px-6 py-2.5 text-sm font-medium text-slate-600 transition-all hover:bg-slate-100 cursor-pointer"
          >
            取消
          </button>
          <button
            onClick={onClose}
            className="rounded-xl bg-gradient-to-r from-blue-500 to-cyan-500 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-200 transition-all hover:shadow-xl hover:shadow-blue-300 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
          >
            确认发放
          </button>
        </div>
      </div>
    </div>
  );
}
