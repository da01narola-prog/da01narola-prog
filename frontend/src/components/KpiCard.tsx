import React from "react";

interface KpiCardProps {
  title: string;
  value: number;
  subtitle?: string;
  accent?: "navy" | "gold" | "emerald" | "sky" | "slate";
  onClick?: () => void;
}

const ACCENTS = {
  navy: "border-t-navy-900 dark:border-t-slate-400",
  gold: "border-t-gold-500",
  emerald: "border-t-emerald-500",
  sky: "border-t-sky-500",
  slate: "border-t-slate-400",
};

export const KpiCard: React.FC<KpiCardProps> = ({ title, value, subtitle, accent = "gold", onClick }) => (
  <div
    onClick={onClick}
    className={`bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 border-t-4 ${ACCENTS[accent]} p-4 shadow-sm hover:shadow-md transition ${
      onClick ? "cursor-pointer" : ""
    }`}
  >
    <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">{title}</p>
    <p className="mt-2 text-2xl font-bold text-navy-900 dark:text-white">{value}</p>
    {subtitle && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
  </div>
);
