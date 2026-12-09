import React from "react";
import { ClassificationCode } from "../types";

const CONFIG: Record<ClassificationCode, { label: string; classes: string }> = {
  A_DIAMOND: {
    label: "A · Diamond Industry",
    classes: "bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-900/40 dark:text-sky-200 dark:border-sky-700",
  },
  B_JEWELLERY: {
    label: "B · Jewellery Industry",
    classes: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-700",
  },
  C_BOTH: {
    label: "C · Both Industries",
    classes: "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-200 dark:border-emerald-700",
  },
  D_KNOWLEDGE: {
    label: "D · Diamond Knowledge",
    classes: "bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-900/40 dark:text-indigo-200 dark:border-indigo-700",
  },
  E_POTENTIAL: {
    label: "E · Potential (Verify)",
    classes: "bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-900/40 dark:text-orange-200 dark:border-orange-700",
  },
  F_NON_RELEVANT: {
    label: "F · Non-Relevant",
    classes: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  },
};

export const ClassificationBadge: React.FC<{ code: ClassificationCode | string }> = ({ code }) => {
  const item = CONFIG[code as ClassificationCode] || CONFIG.E_POTENTIAL;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${item.classes}`}>
      {item.label}
    </span>
  );
};
