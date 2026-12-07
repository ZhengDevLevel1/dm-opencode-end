import { useState, useMemo } from 'react';
import { Send, Users, CheckCircle, Clock, Percent, TrendingUp, Plus, Search, BarChart2, PieChart } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Coupon, Holiday } from './types';
import { initialCoupons, initialHolidays } from './data';
import StatCard from './components/StatCard';
import CouponCard from './components/CouponCard';
import CouponChart from './components/CouponChart';
import HolidaySection from './components/HolidaySection';
import HolidayModal from './components/HolidayModal';
import CouponModal from './components/CouponModal';

export default function App() {
  const [coupons, setCoupons] = useState<Coupon[]>(initialCoupons);
  const [holidays, setHolidays] = useState<Holiday[]>(initialHolidays);
  const [searchQuery, setSearchQuery] = useState('');
  const [showVisualStats, setShowVisualStats] = useState(false);
  const [showOverviewChart, setShowOverviewChart] = useState(false);

  // Modal states
  const [holidayModalOpen, setHolidayModalOpen] = useState(false);
  const [couponModalOpen, setCouponModalOpen] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState<Holiday | null>(null);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);

  // Stats
  const stats = useMemo(() => {
    const totalIssued = coupons.reduce((s, c) => s + c.issued, 0);
    const totalClaimed = coupons.reduce((s, c) => s + c.claimed, 0);
    const totalUsed = coupons.reduce((s, c) => s + c.used, 0);
    const totalExpired = coupons.reduce((s, c) => s + c.expired, 0);
    const claimRate = totalIssued > 0 ? ((totalClaimed / totalIssued) * 100).toFixed(1) : '0.0';
    const useRate = totalIssued > 0 ? ((totalUsed / totalIssued) * 100).toFixed(1) : '0.0';
    return { totalIssued, totalClaimed, totalUsed, totalExpired, claimRate, useRate };
  }, [coupons]);

  // Global max for cross-card comparison
  const globalMax = useMemo(() => {
    let max = 1;
    for (const c of coupons) {
      max = Math.max(max, c.issued, c.claimed, c.used, c.expired);
    }
    return max;
  }, [coupons]);

  // Filter
  const filteredCoupons = useMemo(() => {
    if (!searchQuery.trim()) return coupons;
    const q = searchQuery.toLowerCase();
    return coupons.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.scope.toLowerCase().includes(q) ||
        c.status.toLowerCase().includes(q) ||
        c.applicableProducts.toLowerCase().includes(q)
    );
  }, [coupons, searchQuery]);

  // Holiday handlers
  const handleSaveHoliday = (holiday: Holiday) => {
    setHolidays((prev) => {
      const idx = prev.findIndex((h) => h.id === holiday.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = holiday;
        return copy;
      }
      return [...prev, holiday];
    });
  };

  const handleDeleteHoliday = (id: string) => {
    setHolidays((prev) => prev.filter((h) => h.id !== id));
  };

  // Coupon handlers
  const handleSaveCoupon = (coupon: Coupon) => {
    setCoupons((prev) => {
      const idx = prev.findIndex((c) => c.id === coupon.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = coupon;
        return copy;
      }
      return [...prev, coupon];
    });
  };

  const handleToggleCoupon = (coupon: Coupon) => {
    setCoupons((prev) =>
      prev.map((c) =>
        c.id === coupon.id
          ? { ...c, status: c.status === '启用' ? '停用' : '启用' }
          : c
      )
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/40">
      {/* Decorative background elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-gradient-to-br from-cyan-200/20 to-blue-200/20 rounded-full blur-3xl" />
        <div className="absolute top-1/3 -left-20 w-72 h-72 bg-gradient-to-br from-indigo-200/15 to-purple-200/15 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-80 h-80 bg-gradient-to-br from-pink-200/10 to-rose-200/10 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-8 gap-4"
        >
          <div>
            <div className="flex items-center gap-3 mb-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg shadow-blue-200/50">
                <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
                  <path d="M13 5v2" /><path d="M13 17v2" /><path d="M13 11v2" />
                </svg>
              </div>
              <h1 className="text-2xl font-bold text-gray-900 tracking-tight">优惠券管理</h1>
            </div>
            <p className="text-sm text-gray-500 ml-13 pl-0.5">
              维护全场或指定商品优惠券，店员可在已完成订单中向买家发放。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Toggle: overview chart */}
            <button
              type="button"
              onClick={() => setShowOverviewChart((prev) => !prev)}
              aria-pressed={showOverviewChart}
              className={`inline-flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition-all duration-300 ${
                showOverviewChart
                  ? 'border-purple-200 bg-purple-50 text-purple-700 shadow-sm shadow-purple-100/60'
                  : 'border-gray-200 bg-white text-gray-600 shadow-sm hover:bg-gray-50'
              }`}
            >
              <PieChart className="h-4 w-4" />
              <span className="hidden sm:inline">总览图表</span>
              <span
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-300 ${
                  showOverviewChart ? 'bg-purple-500' : 'bg-gray-300'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-300 ${
                    showOverviewChart ? 'translate-x-4' : 'translate-x-0.5'
                  }`}
                />
              </span>
            </button>
            {/* Create button */}
            <button
              onClick={() => { setEditingCoupon(null); setCouponModalOpen(true); }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 shadow-lg shadow-blue-200/50 hover:shadow-xl hover:shadow-blue-300/50 transition-all duration-300 hover:-translate-y-0.5"
            >
              <Plus className="w-4 h-4" />
              新建优惠券
            </button>
          </div>
        </motion.div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
          <StatCard
            icon={<Send className="w-5 h-5 text-white" />}
            label="发放数量"
            value={stats.totalIssued}
            color="from-blue-400 to-blue-600"
            delay={0}
          />
          <StatCard
            icon={<Users className="w-5 h-5 text-white" />}
            label="领取数量"
            value={stats.totalClaimed}
            color="from-teal-400 to-teal-600"
            delay={0.05}
          />
          <StatCard
            icon={<CheckCircle className="w-5 h-5 text-white" />}
            label="使用数量"
            value={stats.totalUsed}
            color="from-emerald-400 to-emerald-600"
            delay={0.1}
          />
          <StatCard
            icon={<Clock className="w-5 h-5 text-white" />}
            label="过期数量"
            value={stats.totalExpired}
            color="from-amber-400 to-amber-600"
            delay={0.15}
          />
          <StatCard
            icon={<Percent className="w-5 h-5 text-white" />}
            label="领取率"
            value={`${stats.claimRate}%`}
            color="from-purple-400 to-purple-600"
            delay={0.2}
          />
          <StatCard
            icon={<TrendingUp className="w-5 h-5 text-white" />}
            label="使用率"
            value={`${stats.useRate}%`}
            color="from-rose-400 to-rose-600"
            delay={0.25}
          />
        </div>

        {/* Overview Chart */}
        <AnimatePresence>
          {showOverviewChart && <CouponChart coupons={coupons} />}
        </AnimatePresence>

        {/* Holiday Section */}
        <div className="mb-6">
          <HolidaySection
            holidays={holidays}
            onAdd={() => { setEditingHoliday(null); setHolidayModalOpen(true); }}
            onEdit={(h) => { setEditingHoliday(h); setHolidayModalOpen(true); }}
            onDelete={handleDeleteHoliday}
          />
        </div>

        {/* Search & Count & Card Toggle */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.35 }}
          className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 gap-4"
        >
          <div className="relative w-full sm:w-96">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索名称、范围、状态或商品"
              className="w-full pl-11 pr-4 py-3 rounded-xl border-2 border-gray-200 bg-white/80 backdrop-blur-sm text-gray-900 placeholder-gray-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-100 transition-all duration-200 outline-none text-sm shadow-sm"
            />
          </div>
          <div className="flex items-center gap-3">
            {/* Toggle: card visual stats */}
            <button
              type="button"
              onClick={() => setShowVisualStats((prev) => !prev)}
              aria-pressed={showVisualStats}
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all duration-300 ${
                showVisualStats
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-700 shadow-sm'
                  : 'border-gray-200 bg-white text-gray-500 shadow-sm hover:bg-gray-50'
              }`}
            >
              <BarChart2 className="h-3.5 w-3.5" />
              <span>卡片图形</span>
              <span
                className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors duration-300 ${
                  showVisualStats ? 'bg-indigo-500' : 'bg-gray-300'
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-white shadow-sm transition-transform duration-300 ${
                    showVisualStats ? 'translate-x-3' : 'translate-x-0.5'
                  }`}
                />
              </span>
            </button>
            <span className="text-sm text-gray-500 font-medium whitespace-nowrap">
              共 <span className="text-gray-800 font-bold">{filteredCoupons.length}</span> 张
            </span>
          </div>
        </motion.div>

        {/* Coupon Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredCoupons.map((coupon, index) => (
            <CouponCard
              key={coupon.id}
              coupon={coupon}
              index={index}
              showVisualStats={showVisualStats}
              globalMax={globalMax}
              onEdit={(c) => { setEditingCoupon(c); setCouponModalOpen(true); }}
              onToggle={handleToggleCoupon}
            />
          ))}
        </div>

        {filteredCoupons.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center py-20"
          >
            <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center mb-4">
              <Search className="w-8 h-8 text-gray-400" />
            </div>
            <p className="text-gray-500 text-sm">没有找到匹配的优惠券</p>
          </motion.div>
        )}
      </div>

      {/* Modals */}
      <HolidayModal
        isOpen={holidayModalOpen}
        onClose={() => { setHolidayModalOpen(false); setEditingHoliday(null); }}
        onSave={handleSaveHoliday}
        holiday={editingHoliday}
      />
      <CouponModal
        isOpen={couponModalOpen}
        onClose={() => { setCouponModalOpen(false); setEditingCoupon(null); }}
        onSave={handleSaveCoupon}
        coupon={editingCoupon}
      />
    </div>
  );
}
