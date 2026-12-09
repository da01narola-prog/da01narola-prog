import React, { useEffect, useState } from "react";
import { apiFetch } from "../api/client";
import { ChartsPanel } from "../components/ChartsPanel";
import { DashboardData } from "../types";

export const AnalyticsPage: React.FC = () => {
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    apiFetch<DashboardData>("/candidates/dashboard/").then(setData);
  }, []);

  if (!data) return <div className="p-8 text-sm text-slate-500">Loading analytics...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 dark:text-white">Talent Intelligence Analytics</h1>
        <p className="text-sm text-slate-500">Deep-dive insights across diamond, jewellery, certifications, and sourcing channels</p>
      </div>
      <ChartsPanel charts={data.charts} />
    </div>
  );
};
