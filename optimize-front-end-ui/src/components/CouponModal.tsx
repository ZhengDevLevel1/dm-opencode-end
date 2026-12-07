import { useState, useEffect } from 'react';
import Modal from './Modal';
import { Coupon } from '../types';

interface CouponModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (coupon: Coupon) => void;
  coupon?: Coupon | null;
}

export default function CouponModal({ isOpen, onClose, onSave, coupon }: CouponModalProps) {
  const [name, setName] = useState('');
  const [threshold, setThreshold] = useState('0');
  const [amount, setAmount] = useState('');
  const [scope, setScope] = useState<'全场可用' | '指定商品'>('全场可用');
  const [status, setStatus] = useState<'启用' | '停用'>('启用');
  const [validityType, setValidityType] = useState<'固定时间' | '节日有效期'>('固定时间');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');

  useEffect(() => {
    if (coupon) {
      setName(coupon.name);
      setThreshold(coupon.threshold.toString());
      setAmount(coupon.amount.toString());
      setScope(coupon.scope);
      setStatus(coupon.status);
      setValidityType(coupon.validityType);
      setStartTime(coupon.startTime);
      setEndTime(coupon.endTime);
    } else {
      setName('');
      setThreshold('0');
      setAmount('');
      setScope('全场可用');
      setStatus('启用');
      setValidityType('固定时间');
      setStartTime('');
      setEndTime('');
    }
  }, [coupon, isOpen]);

  const handleSave = () => {
    if (!name.trim() || !amount) return;
    onSave({
      id: coupon?.id || Date.now().toString(),
      name: name.trim(),
      threshold: parseFloat(threshold) || 0,
      amount: parseFloat(amount) || 0,
      scope,
      status,
      validityType,
      applicableProducts: scope === '全场可用' ? '全场商品可用' : '指定商品',
      startTime: startTime || '2026-01-01 00:00',
      endTime: endTime || '2027-01-01 23:59',
      issued: coupon?.issued || 0,
      claimed: coupon?.claimed || 0,
      used: coupon?.used || 0,
      expired: coupon?.expired || 0,
    });
    onClose();
  };

  const selectClass = "w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-white text-gray-900 focus:border-blue-400 focus:ring-4 focus:ring-blue-100 transition-all duration-200 outline-none text-sm appearance-none cursor-pointer";
  const inputClass = "w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-white text-gray-900 placeholder-gray-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-100 transition-all duration-200 outline-none text-sm";

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={coupon ? '编辑优惠券' : '新建优惠券'}
      description="优惠金额会从订单商品金额中抵扣，指定商品券仅统计适用商品小计。"
      footer={
        <>
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl text-sm font-medium text-gray-600 bg-white border border-gray-200 hover:bg-gray-50 hover:border-gray-300 transition-all duration-200"
          >
            取消
          </button>
          <button
            onClick={handleSave}
            disabled={!name.trim() || !amount}
            className="px-5 py-2.5 rounded-xl text-sm font-medium text-white bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 shadow-lg shadow-blue-200/50 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
          >
            {coupon ? '保存修改' : '创建优惠券'}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Name */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">优惠券名称</label>
          <div className="relative">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：新客立减 20 元券"
              className={inputClass}
            />
            {name && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full bg-blue-400" />
            )}
          </div>
        </div>

        {/* Threshold and Amount */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">使用门槛（元）</label>
            <input
              type="number"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              placeholder="0"
              min="0"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">优惠金额（元）</label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="请输入金额"
              min="0"
              className={inputClass}
            />
          </div>
        </div>

        {/* Scope and Status */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">适用范围</label>
            <div className="relative">
              <select value={scope} onChange={(e) => setScope(e.target.value as any)} className={selectClass}>
                <option value="全场可用">全场通用</option>
                <option value="指定商品">指定商品</option>
              </select>
              <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
              </div>
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">状态</label>
            <div className="relative">
              <select value={status} onChange={(e) => setStatus(e.target.value as any)} className={selectClass}>
                <option value="启用">启用</option>
                <option value="停用">停用</option>
              </select>
              <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
              </div>
            </div>
          </div>
        </div>

        {/* Validity Type */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">有效期类型</label>
          <div className="relative">
            <select value={validityType} onChange={(e) => setValidityType(e.target.value as any)} className={selectClass}>
              <option value="固定时间">固定时间</option>
              <option value="节日有效期">节日有效期</option>
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
            </div>
          </div>
        </div>

        {/* Times */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">开始时间</label>
            <input
              type="datetime-local"
              value={startTime.replace(' ', 'T')}
              onChange={(e) => setStartTime(e.target.value.replace('T', ' '))}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">结束时间</label>
            <input
              type="datetime-local"
              value={endTime.replace(' ', 'T')}
              onChange={(e) => setEndTime(e.target.value.replace('T', ' '))}
              className={inputClass}
            />
          </div>
        </div>
      </div>
    </Modal>
  );
}
