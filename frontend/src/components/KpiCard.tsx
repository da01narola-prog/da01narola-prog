import React from "react";

interface KpiCardProps {
  title: string;
  value: number;
  total?: number;
  subtitle?: string;
  icon?: React.ReactNode;
  accent?: "navy" | "gold" | "emerald" | "sky" | "indigo" | "amber" | "slate";
  onClick?: () => void;
}

const ACCENTS = {
  navy: {
    border: "border-t-slate-800 dark:border-t-slate-400",
    bg: "from-white to-slate-50/70 dark:from-navy-900 dark:to-navy-800/40",
    bar: "bg-slate-700",
    icon: "bg-slate-100 text-slate-700 dark:bg-navy-800 dark:text-slate-300",
  },
  gold: {
    border: "border-t-gold-500",
    bg: "from-white to-amber-50/50 dark:from-navy-900 dark:to-amber-950/20",
    bar: "bg-gold-500",
    icon: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-gold-400",
  },
  emerald: {
    border: "border-t-emerald-500",
    bg: "from-white to-emerald-50/50 dark:from-navy-900 dark:to-emerald-950/20",
    bar: "bg-emerald-500",
    icon: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400",
  },
  sky: {
    border: "border-t-sky-500",
    bg: "from-white to-sky-50/50 dark:from-navy-900 dark:to-sky-950/20",
    bar: "bg-sky-500",
    icon: "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-400",
  },
  indigo: {
    border: "border-t-indigo-500",
    bg: "from-white to-indigo-50/50 dark:from-navy-900 dark:to-indigo-950/20",
    bar: "bg-indigo-500",
    icon: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-400",
  },
  amber: {
    border: "border-t-amber-500",
    bg: "from-white to-orange-50/50 dark:from-navy-900 dark:to-orange-950/20",
    bar: "bg-amber-500",
    icon: "bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-amber-400",
  },
  slate: {
    border: "border-t-slate-400",
    bg: "from-white to-slate-50/60 dark:from-navy-900 dark:to-navy-800/30",
    bar: "bg-slate-400",
    icon: "bg-slate-100 text-slate-600 dark:bg-navy-800 dark:text-slate-400",
  },
};

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  total,
  subtitle,
  icon,
  accent = "gold",
  onClick,
}) => {
  const style = ACCENTS[accent];
  const pct = total ? Math.min(100, Math.round((value / Math.max(1, total)) * 100)) : null;

  return (
    <div
      onClick={onClick}
      className={`bg-gradient-to-br ${style.bg} rounded-xl border border-slate-200 dark:border-navy-700 border-t-4 ${style.border} p-4 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all ${
        onClick ? "cursor-pointer" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{title}</p>
        {icon && <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${style.icon}`}>{icon}</div>}
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <p className="text-3xl font-extrabold tabular-nums text-navy-900 dark:text-white">{value}</p>
        {pct !== null && (
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-navy-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-navy-700">
            {pct}%
          </span>
        )}
      </div>
      {subtitle && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
      <div className="mt-3 h-1 rounded-full bg-slate-100 dark:bg-navy-800 overflow-hidden">
        <div className={`h-full rounded-full ${style.bar}`} style={{ width: `${pct !== null ? pct : 100}%` }} />
      </div>
    </div>
  );
};
