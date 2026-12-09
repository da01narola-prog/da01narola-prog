import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../api/client";
import { CandidateListItem } from "../types";

const STAGES = [
  { key: "NEW", label: "New Intake" },
  { key: "SCREENED", label: "AI Screened" },
  { key: "UNDER_REVIEW", label: "HR Review" },
  { key: "SHORTLISTED", label: "Shortlisted" },
  { key: "INTERVIEW_SCHEDULED", label: "Interview" },
  { key: "OFFERED", label: "Offered / Hired" },
];

export const PipelinePage: React.FC = () => {
  const navigate = useNavigate();
  const [candidates, setCandidates] = useState<CandidateListItem[]>([]);
  const [interviews, setInterviews] = useState<any[]>([]);

  const loadData = async () => {
    const [cRes, iRes] = await Promise.all([
      apiFetch<any>("/candidates/list/?page_size=100"),
      apiFetch<any>("/candidates/interviews/"),
    ]);
    setCandidates(cRes.results || []);
    setInterviews(iRes.results || iRes);
  };

  useEffect(() => {
    loadData();
  }, []);

  const moveStage = async (candidateId: number, hr_status: string) => {
    await apiFetch(`/candidates/list/${candidateId}/update_status/`, {
      method: "POST",
      body: JSON.stringify({ hr_status }),
    });
    loadData();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 dark:text-white">Interview & Hiring Pipeline</h1>
        <p className="text-sm text-slate-500">Track candidates across screening, gemology tests, operations rounds, and offers</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {STAGES.map((st) => {
          const items = candidates.filter((c) =>
            st.key === "OFFERED" ? c.hr_status === "OFFERED" || c.hr_status === "HIRED" : c.hr_status === st.key
          );
          return (
            <div key={st.key} className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 p-3 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-navy-800 pb-2">
                <span className="text-xs font-bold uppercase tracking-wider">{st.label}</span>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-navy-800 text-[11px] font-bold">
                  {items.length}
                </span>
              </div>
              <div className="space-y-2">
                {items.map((c) => (
                  <div key={c.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-navy-800 border border-slate-200 dark:border-navy-700 text-xs space-y-1.5">
                    <button
                      onClick={() => navigate(`/candidates/${c.id}`)}
                      className="font-semibold text-navy-900 dark:text-white hover:text-gold-600 text-left"
                    >
                      {c.full_name}
                    </button>
                    <p className="text-[11px] text-slate-500">{c.current_designation || c.effective_classification}</p>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-gold-600">{c.ai_screening_score}/100</span>
                      <select
                        value={c.hr_status}
                        onChange={(e) => moveStage(c.id, e.target.value)}
                        className="text-[10px] bg-white dark:bg-navy-900 border rounded px-1 py-0.5"
                      >
                        {STAGES.map((s) => (
                          <option key={s.key} value={s.key}>{s.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Scheduled Interviews Table */}
      <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 p-5">
        <h2 className="text-sm font-bold mb-3">Scheduled Interviews</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-navy-700 text-slate-500">
                <th className="p-2.5">Candidate</th>
                <th className="p-2.5">Stage</th>
                <th className="p-2.5">Mode</th>
                <th className="p-2.5">Scheduled At</th>
                <th className="p-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
              {interviews.map((iv) => (
                <tr key={iv.id}>
                  <td className="p-2.5 font-semibold">{iv.candidate_name} ({iv.candidate_code})</td>
                  <td className="p-2.5">{iv.stage}</td>
                  <td className="p-2.5">{iv.mode}</td>
                  <td className="p-2.5">{new Date(iv.scheduled_at).toLocaleString()}</td>
                  <td className="p-2.5">{iv.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
