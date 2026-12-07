import { type ReactNode } from 'react';

interface StatsCardProps {
  icon: ReactNode;
  label: string;
  value: number;
  gradient: string;
  iconBg: string;
}

export default function StatsCard({ icon, label, value, gradient, iconBg }: StatsCardProps) {
  return (
    <div className={`group relative overflow-hidden rounded-2xl border border-white/60 bg-white/70 backdrop-blur-sm p-5 transition-all duration-300 hover:shadow-lg hover:shadow-${gradient}/10 hover:-translate-y-0.5`}>
      {/* Decorative gradient blob */}
      <div className={`absolute -top-8 -right-8 h-24 w-24 rounded-full ${gradient} opacity-[0.08] blur-2xl transition-all duration-500 group-hover:opacity-[0.15] group-hover:scale-150`} />
      
      <div className="relative flex items-center gap-4">
        <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${iconBg} shadow-sm`}>
          {icon}
        </div>
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="text-2xl font-bold text-slate-800 tracking-tight">{value.toLocaleString()}</p>
        </div>
      </div>
    </div>
  );
}
