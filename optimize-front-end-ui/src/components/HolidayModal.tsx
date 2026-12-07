import { useState, useEffect } from 'react';
import Modal from './Modal';
import { Holiday } from '../types';

interface HolidayModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (holiday: Holiday) => void;
  holiday?: Holiday | null;
}

const months = Array.from({ length: 12 }, (_, i) => i + 1);
const days = Array.from({ length: 31 }, (_, i) => i + 1);

export default function HolidayModal({ isOpen, onClose, onSave, holiday }: HolidayModalProps) {
  const [name, setName] = useState('');
  const [startMonth, setStartMonth] = useState(1);
  const [startDay, setStartDay] = useState(1);
  const [endMonth, setEndMonth] = useState(1);
  const [endDay, setEndDay] = useState(1);

  useEffect(() => {
    if (holiday) {
      setName(holiday.name);
      // Parse dates like "1月2日"
      const startMatch = holiday.startDate.match(/(\d+)月(\d+)日/);
      const endMatch = holiday.endDate.match(/(\d+)月(\d+)日/);
      if (startMatch) { setStartMonth(parseInt(startMatch[1])); setStartDay(parseInt(startMatch[2])); }
      if (endMatch) { setEndMonth(parseInt(endMatch[1])); setEndDay(parseInt(endMatch[2])); }
    } else {
      setName('');
      setStartMonth(1);
      setStartDay(1);
      setEndMonth(1);
      setEndDay(1);
    }
  }, [holiday, isOpen]);

  const handleSave = () => {
    if (!name.trim()) return;
    onSave({
      id: holiday?.id || Date.now().toString(),
      name: name.trim(),
      startDate: `${startMonth}月${startDay}日`,
      endDate: `${endMonth}月${endDay}日`,
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={holiday ? '编辑节日' : '新增节日'}
      description="按每年固定月日循环，跨年节日可设置结束月份小于开始月份。"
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
            disabled={!name.trim()}
            className="px-5 py-2.5 rounded-xl text-sm font-medium text-white bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 shadow-lg shadow-blue-200/50 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
          >
            {holiday ? '保存修改' : '创建节日'}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Name */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">节日名称</label>
          <div className="relative">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：春节"
              className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-white text-gray-900 placeholder-gray-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-100 transition-all duration-200 outline-none text-sm"
            />
            {name && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full bg-blue-400" />
            )}
          </div>
        </div>

        {/* Dates */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">开始日期</label>
            <div className="flex gap-2">
              <select
                value={startMonth}
                onChange={(e) => setStartMonth(Number(e.target.value))}
                className="flex-1 px-3 py-3 rounded-xl border-2 border-gray-200 bg-white text-gray-900 focus:border-blue-400 focus:ring-4 focus:ring-blue-100 transition-all duration-200 outline-none text-sm appearance-none cursor-pointer"
              >
                {months.map((m) => (
                  <option key={m} value={m}>{m}月</option>
                ))}
              </select>
              <select
                value={startDay}
                onChange={(e) => setStartDay(Number(e.target.value))}
                className="flex-1 px-3 py-3 rounded-xl border-2 border-gray-200 bg-white text-gray-900 focus:border-blue-400 focus:ring-4 focus:ring-blue-100 transition-all duration-200 outline-none text-sm appearance-none cursor-pointer"
              >
                {days.map((d) => (
                  <option key={d} value={d}>{d}日</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">结束日期</label>
            <div className="flex gap-2">
              <select
                value={endMonth}
                onChange={(e) => setEndMonth(Number(e.target.value))}
                className="flex-1 px-3 py-3 rounded-xl border-2 border-gray-200 bg-white text-gray-900 focus:border-blue-400 focus:ring-4 focus:ring-blue-100 transition-all duration-200 outline-none text-sm appearance-none cursor-pointer"
              >
                {months.map((m) => (
                  <option key={m} value={m}>{m}月</option>
                ))}
              </select>
              <select
                value={endDay}
                onChange={(e) => setEndDay(Number(e.target.value))}
                className="flex-1 px-3 py-3 rounded-xl border-2 border-gray-200 bg-white text-gray-900 focus:border-blue-400 focus:ring-4 focus:ring-blue-100 transition-all duration-200 outline-none text-sm appearance-none cursor-pointer"
              >
                {days.map((d) => (
                  <option key={d} value={d}>{d}日</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
