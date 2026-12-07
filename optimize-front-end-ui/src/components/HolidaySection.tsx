import { Holiday } from '../types';
import { CalendarHeart, Plus, Edit3, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';

interface HolidaySectionProps {
  holidays: Holiday[];
  onAdd: () => void;
  onEdit: (holiday: Holiday) => void;
  onDelete: (id: string) => void;
}

export default function HolidaySection({ holidays, onAdd, onEdit, onDelete }: HolidaySectionProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.3 }}
      className="rounded-2xl bg-white border border-gray-100 shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-pink-50 to-rose-50 text-rose-500">
            <CalendarHeart className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900 text-[15px]">节日有效期</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              节日按每年固定月日循环，优惠券可选择在节日期间生效。
            </p>
          </div>
        </div>
        <button
          onClick={onAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium text-blue-600 bg-blue-50 border border-blue-200 hover:bg-blue-100 hover:shadow-md hover:shadow-blue-100/50 transition-all duration-200"
        >
          <Plus className="w-4 h-4" />
          新增节日
        </button>
      </div>

      {/* Holiday list */}
      {holidays.length > 0 && (
        <div className="px-6 pb-5">
          <div className="flex flex-wrap gap-2">
            {holidays.map((holiday) => (
              <motion.div
                key={holiday.id}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="group flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-br from-gray-50 to-slate-50 border border-gray-100 hover:border-blue-200 hover:from-blue-50 hover:to-indigo-50 transition-all duration-200"
              >
                <div>
                  <span className="text-sm font-medium text-gray-800">{holiday.name}</span>
                  <span className="text-xs text-gray-500 ml-2">
                    {holiday.startDate} - {holiday.endDate}
                  </span>
                </div>
                <div className="flex items-center gap-0.5 ml-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                  <button
                    onClick={() => onEdit(holiday)}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-all"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onDelete(holiday.id)}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}
