import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Filter, RefreshCw, Upload } from "lucide-react";
import { apiFetch } from "../api/client";
import { ChartsPanel } from "../components/ChartsPanel";
import { KpiCard } from "../components/KpiCard";
import { DashboardData } from "../types";

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [classification, setClassification] = useState("");
  const [sourceType, setSourceType] = useState("");
  const [minScore, setMinScore] = useState("");
  const [loading, setLoading] = useState(true);

  const loadDashboard = async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (classification) params.set("classification", classification);
    if (sourceType) params.set("source_type", sourceType);
    if (minScore) params.set("min_score", minScore);
    try {
      const res = await apiFetch<DashboardData>(`/candidates/dashboard/?${params.toString()}`);
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [classification, sourceType, minScore]);

  if (!data && loading) {
    return <div className="p-10 text-center text-sm text-slate-500">Loading Diamond Talent Analytics...</div>;
  }

  const k = data?.kpis;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">Recruitment Intelligence Dashboard</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time WhatsApp & AI screening overview across Diamond and Jewellery talent pools
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-lg px-3 py-1.5 text-xs">
            <Filter className="w-3.5 h-3.5 text-gold-500" />
            <select
              value={classification}
              onChange={(e) => setClassification(e.target.value)}
              className="bg-transparent focus:outline-none"
            >
              <option value="">All Classifications</option>
              <option value="A_DIAMOND">A · Diamond Industry</option>
              <option value="B_JEWELLERY">B · Jewellery Industry</option>
              <option value="C_BOTH">C · Both Industries</option>
              <option value="D_KNOWLEDGE">D · Diamond Knowledge</option>
              <option value="E_POTENTIAL">E · Potential</option>
              <option value="F_NON_RELEVANT">F · Non-Relevant</option>
            </select>
          </div>

          <select
            value={sourceType}
            onChange={(e) => setSourceType(e.target.value)}
            className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-lg px-3 py-1.5 text-xs"
          >
            <option value="">All Sources</option>
            <option value="WHATSAPP">WhatsApp Business</option>
            <option value="MANUAL_UPLOAD">Manual Upload</option>
          </select>

          <select
            value={minScore}
            onChange={(e) => setMinScore(e.target.value)}
            className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-lg px-3 py-1.5 text-xs"
          >
            <option value="">Any AI Score</option>
            <option value="75">Score 75+</option>
            <option value="50">Score 50+</option>
          </select>

          <button
            onClick={loadDashboard}
            className="p-2 rounded-lg border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 hover:bg-slate-50"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4 text-slate-600 dark:text-slate-300" />
          </button>

          <button
            onClick={() => navigate("/inbox")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold shadow-sm"
          >
            <Upload className="w-3.5 h-3.5 text-gold-400" />
            Upload / Simulate WhatsApp
          </button>
        </div>
      </div>

      {/* 10 Enterprise KPI Cards */}
      {k && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <KpiCard title="Resumes Received" value={k.total_resumes_received} accent="navy" onClick={() => navigate("/candidates")} />
          <KpiCard title="Candidates Analyzed" value={k.total_candidates_analyzed} accent="navy" />
          <KpiCard title="Diamond Industry" value={k.diamond_industry_candidates} accent="sky" onClick={() => navigate("/candidates/diamond")} />
          <KpiCard title="Jewellery Industry" value={k.jewellery_industry_candidates} accent="gold" onClick={() => navigate("/candidates/jewellery")} />
          <KpiCard title="Both Industries" value={k.both_industries_candidates} accent="emerald" onClick={() => navigate("/candidates/both")} />
          <KpiCard title="Diamond Knowledge" value={k.diamond_knowledge_candidates} subtitle="GIA / IGI / HRD" accent="sky" />
          <KpiCard title="Potential (Verify)" value={k.potential_candidates} accent="gold" />
          <KpiCard title="Non-Relevant" value={k.non_relevant_candidates} accent="slate" />
          <KpiCard title="Shortlisted" value={k.shortlisted_candidates} accent="emerald" onClick={() => navigate("/candidates/shortlisted")} />
          <KpiCard title="Pending Processing" value={k.pending_processing} accent="slate" />
        </div>
      )}

      {data && <ChartsPanel charts={data.charts} />}
    </div>
  );
};
