import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Download } from "lucide-react";
import { apiDownload, apiFetch } from "../api/client";
import { ClassificationBadge } from "../components/ClassificationBadge";
import { ScoreBadge } from "../components/ScoreBadge";
import { CandidateDetail } from "../types";

export const ComparePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const idsParam = searchParams.get("ids") || "";
  const [candidates, setCandidates] = useState<Array<CandidateDetail & { jd_match?: any }>>([]);
  const [jdText, setJdText] = useState("");

  const loadComparison = async () => {
    const ids = idsParam.split(",").map((x) => Number(x.trim())).filter(Boolean);
    if (ids.length < 2) return;
    const res = await apiFetch<{ candidates: any[] }>("/candidates/list/compare/", {
      method: "POST",
      body: JSON.stringify({ candidate_ids: ids, job_description: jdText }),
    });
    setCandidates(res.candidates);
  };

  useEffect(() => {
    loadComparison();
  }, [idsParam]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">Side-by-Side Candidate Comparison</h1>
          <p className="text-xs text-slate-500">Compare diamond/jewellery experience, certifications, skills, and job relevance</p>
        </div>
        {idsParam && (
          <button
            onClick={() => apiDownload(`/api/candidates/list/compare-report/?ids=${idsParam}`, "candidate_comparison_report.csv")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-navy-900 text-white text-xs font-semibold"
          >
            <Download className="w-4 h-4 text-gold-400" /> Download Comparison Report
          </button>
        )}
      </div>

      <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 p-4 flex gap-3">
        <input
          value={jdText}
          onChange={(e) => setJdText(e.target.value)}
          placeholder="Optional: Paste target Job Description to calculate job-specific relevance..."
          className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 text-xs"
        />
        <button onClick={loadComparison} className="px-4 py-2 rounded-lg bg-gold-500 text-navy-950 text-xs font-semibold">
          Re-Evaluate Relevance
        </button>
      </div>

      {candidates.length < 2 ? (
        <div className="p-8 bg-white dark:bg-navy-900 rounded-xl border text-center text-sm text-slate-500">
          Select at least 2 candidates from the Candidate Database to compare them side by side.
        </div>
      ) : (
        <div className="overflow-x-auto bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 shadow-sm">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-navy-800 border-b border-slate-200 dark:border-navy-700">
                <th className="p-3.5 w-48 font-semibold">Attribute</th>
                {candidates.map((c) => (
                  <th key={c.id} className="p-3.5 font-bold text-navy-900 dark:text-white">
                    {c.full_name} <span className="font-mono text-[11px] text-slate-400">({c.candidate_code})</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
              <tr>
                <td className="p-3.5 font-semibold">Classification</td>
                {candidates.map((c) => (
                  <td key={c.id} className="p-3.5"><ClassificationBadge code={c.effective_classification} /></td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-semibold">AI Screening Score</td>
                {candidates.map((c) => (
                  <td key={c.id} className="p-3.5"><ScoreBadge score={c.ai_screening_score} confidence={c.screening_confidence} /></td>
                ))}
              </tr>
              {candidates.some((c) => c.jd_match) && (
                <tr>
                  <td className="p-3.5 font-semibold text-gold-600">Job-Specific Match</td>
                  {candidates.map((c) => (
                    <td key={c.id} className="p-3.5 font-bold">{c.jd_match ? `${c.jd_match.match_score}%` : "—"}</td>
                  ))}
                </tr>
              )}
              <tr>
                <td className="p-3.5 font-semibold">Current Designation & Company</td>
                {candidates.map((c) => (
                  <td key={c.id} className="p-3.5">{c.current_designation} at {c.current_company || "—"}</td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-semibold">Experience (Total / Diamond / Jewellery)</td>
                {candidates.map((c) => (
                  <td key={c.id} className="p-3.5">
                    {c.total_experience_years}y / {c.diamond_experience_years}y / {c.jewellery_experience_years}y
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-semibold">Certifications</td>
                {candidates.map((c) => (
                  <td key={c.id} className="p-3.5">
                    {c.certifications.map((ct) => ct.name).join(", ") || "None listed"}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-semibold">Skills</td>
                {candidates.map((c) => (
                  <td key={c.id} className="p-3.5">
                    <div className="flex flex-wrap gap-1">
                      {c.skills.map((s) => (
                        <span key={s.id} className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-navy-800">{s.skill_name}</span>
                      ))}
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-semibold">Employment History</td>
                {candidates.map((c) => (
                  <td key={c.id} className="p-3.5 space-y-1">
                    {c.employment_history.map((e) => (
                      <div key={e.id}>• {e.designation} @ {e.company_name} ({e.industry_type})</div>
                    ))}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
