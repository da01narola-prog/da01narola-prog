import React from "react";

export const ScoreBadge: React.FC<{ score: number; confidence?: number }> = ({ score, confidence }) => {
  const color =
    score >= 75
      ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800"
      : score >= 45
      ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800"
      : "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700";

  return (
    <div className="inline-flex items-center gap-1.5">
      <span className={`px-2.5 py-0.5 rounded-lg text-xs font-semibold border ${color}`}>
        {score.toFixed(1)} / 100
      </span>
      {confidence !== undefined && (
        <span className="text-[11px] text-slate-500 dark:text-slate-400">{Math.round(confidence)}% conf.</span>
      )}
    </div>
  );
};
