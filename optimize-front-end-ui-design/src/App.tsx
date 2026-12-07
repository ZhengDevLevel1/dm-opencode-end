import { useState } from 'react';
import { Plus, Search, Layers, Users, CheckCircle, Ticket, TrendingUp, BarChart3, PieChart as PieChartIcon, LayoutGrid } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import StatsCard from './components/StatsCard';
import CouponCard from './components/CouponCard';
import CreateModal from './components/CreateModal';
import { mockCoupons, stats } from './data';

export default function App() {
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [coupons, setCoupons] = useState(mockCoupons);
  const [showSummaryChart, setShowSummaryChart] = useState(false);
  const [showCardChart, setShowCardChart] = useState(false);

  const filteredCoupons = coupons.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.creator.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleDelete = (id: string) => {
    setCoupons((prev) => prev.filter((c) => c.id !== id));
  };

  // Data for summary chart
  const summaryData = [
    { name: '覆盖用户', value: stats.coveredUsers, color: '#3b82f6' },
    { name: '已领取', value: stats.claimed, color: '#f59e0b' },
    { name: '已使用', value: stats.used || 0, color: '#a855f7' },
  ];

  // Data for coupon distribution (amount-based)
  const distributionData = coupons.map(c => ({
    name: c.name.length > 8 ? c.name.substring(0, 8) + '...' : c.name,
    amount: c.amount,
    claimed: c.claimed
  }));

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-cyan-50/20">
      {/* Decorative background elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 h-96 w-96 rounded-full bg-gradient-to-br from-blue-200/30 to-cyan-200/30 blur-3xl" />
        <div className="absolute top-1/3 -left-40 h-96 w-96 rounded-full bg-gradient-to-br from-purple-200/20 to-pink-200/20 blur-3xl" />
        <div className="absolute bottom-0 right-1/4 h-96 w-96 rounded-full bg-gradient-to-br from-teal-200/20 to-emerald-200/20 blur-3xl" />
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-500 text-white shadow-lg shadow-blue-200/50">
              <Ticket className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-800 tracking-tight">优惠券发放</h1>
              <p className="text-sm text-slate-400 mt-0.5">
                发放每日、节日或周年庆优惠券，也可以定向发给新注册用户和指定用户。
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowSummaryChart(!showSummaryChart)}
              className={`inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold transition-all duration-300 shadow-lg cursor-pointer ${
                showSummaryChart 
                ? 'bg-white text-blue-600 shadow-blue-100' 
                : 'bg-slate-100 text-slate-600 shadow-slate-100 hover:bg-white'
              }`}
            >
              {showSummaryChart ? <LayoutGrid className="h-4 w-4" /> : <BarChart3 className="h-4 w-4" />}
              {showSummaryChart ? '显示面板' : '数据概览'}
            </button>
            <button
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-blue-500 to-cyan-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-200/50 transition-all duration-300 hover:shadow-xl hover:shadow-blue-300/50 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              新建发放
            </button>
          </div>
        </div>

        {/* Stats Cards Section */}
        {!showSummaryChart && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8 animate-in fade-in slide-in-from-top-4 duration-500">
            <StatsCard
              icon={<Layers className="h-5 w-5 text-blue-500" />}
              label="发放批次"
              value={stats.batches}
              gradient="bg-blue-500"
              iconBg="bg-gradient-to-br from-blue-50 to-blue-100"
            />
            <StatsCard
              icon={<Users className="h-5 w-5 text-emerald-500" />}
              label="覆盖用户"
              value={stats.coveredUsers}
              gradient="bg-emerald-500"
              iconBg="bg-gradient-to-br from-emerald-50 to-emerald-100"
            />
            <StatsCard
              icon={<CheckCircle className="h-5 w-5 text-amber-500" />}
              label="已领取"
              value={stats.claimed}
              gradient="bg-amber-500"
              iconBg="bg-gradient-to-br from-amber-50 to-amber-100"
            />
            <StatsCard
              icon={<TrendingUp className="h-5 w-5 text-purple-500" />}
              label="已使用"
              value={stats.used}
              gradient="bg-purple-500"
              iconBg="bg-gradient-to-br from-purple-50 to-purple-100"
            />
          </div>
        )}

        {/* Global Summary Chart Section */}
        {showSummaryChart && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8 animate-in fade-in zoom-in-95 duration-500">
            <div className="lg:col-span-2 rounded-3xl bg-white/70 backdrop-blur-md border border-white p-6 shadow-xl shadow-blue-900/5">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <BarChart3 className="h-5 w-5 text-blue-500" />
                  发放趋势分析
                </h3>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={distributionData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                    <Tooltip 
                      contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 25px rgba(0,0,0,0.1)' }}
                      cursor={{ fill: '#f8fafc' }}
                    />
                    <Legend />
                    <Bar name="面值 (¥)" dataKey="amount" fill="#3b82f6" radius={[6, 6, 0, 0]} barSize={32} />
                    <Bar name="已领取数量" dataKey="claimed" fill="#10b981" radius={[6, 6, 0, 0]} barSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            
            <div className="rounded-3xl bg-white/70 backdrop-blur-md border border-white p-6 shadow-xl shadow-blue-900/5">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <PieChartIcon className="h-5 w-5 text-purple-500" />
                  用户覆盖比例
                </h3>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summaryData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={8}
                      dataKey="value"
                    >
                      {summaryData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 25px rgba(0,0,0,0.1)' }}
                    />
                    <Legend verticalAlign="bottom" height={36}/>
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* Search Bar */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative max-w-md w-full">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索发放名称、优惠券或创建人"
              className="w-full rounded-2xl border border-slate-200/80 bg-white/80 backdrop-blur-sm py-3 pl-11 pr-4 text-sm text-slate-700 placeholder:text-slate-300 shadow-sm transition-all duration-300 focus:border-blue-300 focus:bg-white focus:shadow-md focus:ring-4 focus:ring-blue-50 outline-none"
            />
          </div>
          <div className="flex items-center gap-4">
            {/* Global card chart toggle */}
            <div className="flex items-center gap-2.5 rounded-2xl bg-white/80 backdrop-blur-sm border border-slate-200/80 px-4 py-2.5 shadow-sm">
              <span className="text-xs font-medium text-slate-500 select-none whitespace-nowrap">
                {showCardChart ? '图表模式' : '数字模式'}
              </span>
              <button
                onClick={() => setShowCardChart(!showCardChart)}
                className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors duration-300 focus:outline-none cursor-pointer ${
                  showCardChart ? 'bg-blue-500' : 'bg-slate-200'
                }`}
              >
                <span
                  className={`inline-block h-4.5 w-4.5 rounded-full bg-white shadow-md transform transition-transform duration-300 ${
                    showCardChart ? 'translate-x-6' : 'translate-x-1'
                  }`}
                  style={{ width: '18px', height: '18px' }}
                />
                <span className="absolute left-1.5 top-1/2 -translate-y-1/2">
                  {!showCardChart && <BarChart3 className="h-3 w-3 text-slate-400" />}
                </span>
                <span className="absolute right-1.5 top-1/2 -translate-y-1/2">
                  {showCardChart && <BarChart3 className="h-3 w-3 text-white" />}
                </span>
              </button>
            </div>
            <div className="text-xs text-slate-400 font-medium whitespace-nowrap">
              共 {filteredCoupons.length} 个发放记录
            </div>
          </div>
        </div>

        {/* Coupon Grid */}
        {filteredCoupons.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredCoupons.map((coupon) => (
              <CouponCard key={coupon.id} coupon={coupon} onDelete={handleDelete} showChart={showCardChart} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 mb-4">
              <Ticket className="h-8 w-8 text-slate-300" />
            </div>
            <p className="text-slate-400 text-sm">暂无匹配的优惠券发放记录</p>
          </div>
        )}
      </div>

      {/* Create Modal */}
      <CreateModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </div>
  );
}
