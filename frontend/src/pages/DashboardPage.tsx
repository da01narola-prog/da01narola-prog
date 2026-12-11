import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Award, Clock, Crown, Filter, Gem, Inbox, RefreshCw, SearchCheck, Sparkles, Star, Upload, Users, XCircle } from "lucide-react";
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

      {/* Executive Snapshot Banner */}
      {k && (
        <div className="rounded-2xl bg-gradient-to-r from-navy-900 via-slate-900 to-navy-800 text-white p-5 border border-gold-500/30 shadow-lg flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-gold-400">Executive Talent Snapshot</p>
            <h2 className="text-lg font-extrabold mt-0.5">
              {k.total_resumes_received
                ? Math.round(((k.diamond_industry_candidates + k.jewellery_industry_candidates + k.both_industries_candidates) / k.total_resumes_received) * 100)
                : 0}% Direct Diamond & Jewellery Industry Match
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              {k.diamond_industry_candidates + k.jewellery_industry_candidates + k.both_industries_candidates} domain-verified profiles out of {k.total_resumes_received} total candidates
            </p>
          </div>
          <div className="flex flex-wrap gap-6">
            <div className="border-l-2 border-gold-500/50 pl-3.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Avg AI Score</div>
              <div className="text-xl font-extrabold text-gold-400">{k.average_ai_score ?? 0}<span className="text-xs text-slate-400">/100</span></div>
            </div>
            <div className="border-l-2 border-gold-500/50 pl-3.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Interviews</div>
              <div className="text-xl font-extrabold">{k.interview_scheduled_candidates ?? 0}</div>
            </div>
            <div className="border-l-2 border-gold-500/50 pl-3.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Hired</div>
              <div className="text-xl font-extrabold text-emerald-400">{k.hired_candidates ?? 0}</div>
            </div>
            <div className="border-l-2 border-gold-500/50 pl-3.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">WhatsApp / Portal</div>
              <div className="text-xl font-extrabold">{(k.whatsapp_intake_count ?? 0) + (k.portal_intake_count ?? 0)}</div>
            </div>
          </div>
        </div>
      )}

      {/* 10 Enhanced Enterprise KPI Cards */}
      {k && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <KpiCard title="Resumes Received" value={k.total_resumes_received} subtitle="Total intake pool" icon={<Inbox className="w-4 h-4" />} accent="navy" onClick={() => navigate("/candidates")} />
          <KpiCard title="Candidates Analyzed" value={k.total_candidates_analyzed} total={k.total_resumes_received} subtitle="AI screened & scored" icon={<Sparkles className="w-4 h-4" />} accent="indigo" />
          <KpiCard title="Diamond Industry" value={k.diamond_industry_candidates} total={k.total_resumes_received} subtitle="Class A · Rough & Polished" icon={<Gem className="w-4 h-4" />} accent="sky" onClick={() => navigate("/candidates/diamond")} />
          <KpiCard title="Jewellery Industry" value={k.jewellery_industry_candidates} total={k.total_resumes_received} subtitle="Class B · Mfg, CAD & Retail" icon={<Crown className="w-4 h-4" />} accent="gold" onClick={() => navigate("/candidates/jewellery")} />
          <KpiCard title="Both Industries" value={k.both_industries_candidates} total={k.total_resumes_received} subtitle="Class C · Dual domain" icon={<Users className="w-4 h-4" />} accent="emerald" onClick={() => navigate("/candidates/both")} />
          <KpiCard title="Diamond Knowledge" value={k.diamond_knowledge_candidates} total={k.total_resumes_received} subtitle="GIA / IGI / HRD" icon={<Award className="w-4 h-4" />} accent="sky" />
          <KpiCard title="Potential (Verify)" value={k.potential_candidates} total={k.total_resumes_received} subtitle="Class E · HR check" icon={<SearchCheck className="w-4 h-4" />} accent="amber" />
          <KpiCard title="Non-Relevant" value={k.non_relevant_candidates} total={k.total_resumes_received} subtitle="Outside domain" icon={<XCircle className="w-4 h-4" />} accent="slate" />
          <KpiCard title="Shortlisted" value={k.shortlisted_candidates} total={k.total_resumes_received} subtitle="Ready for interview" icon={<Star className="w-4 h-4" />} accent="emerald" onClick={() => navigate("/candidates/shortlisted")} />
          <KpiCard title="Pending Processing" value={k.pending_processing} total={k.total_resumes_received} subtitle="Screening queue" icon={<Clock className="w-4 h-4" />} accent="slate" />
        </div>
      )}

      {data && <ChartsPanel charts={data.charts} />}
    </div>
  );
};
