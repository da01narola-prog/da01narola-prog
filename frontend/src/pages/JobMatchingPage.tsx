import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Briefcase, Check, Sparkles, X } from "lucide-react";
import { apiFetch } from "../api/client";
import { ClassificationBadge } from "../components/ClassificationBadge";

export const JobMatchingPage: React.FC = () => {
  const navigate = useNavigate();
  const [savedJobs, setSavedJobs] = useState<any[]>([]);
  const [title, setTitle] = useState("");
  const [rawText, setRawText] = useState(
    "Seeking a GIA certified Senior Diamond Grader with 4+ years experience in polished diamonds, 4Cs, diamond assortment, Rapaport pricing, and lab-grown diamonds (CVD/HPHT)."
  );
  const [result, setResult] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiFetch<any>("/candidates/jobs/").then((d) => setSavedJobs(d.results || d));
  }, []);

  const runMatch = async (e?: React.FormEvent, existingJd?: any) => {
    if (e) e.preventDefault();
    setLoading(true);
    try {
      const payload = existingJd
        ? { job_description_id: existingJd.id }
        : { raw_text: rawText, title: title || undefined };
      const res = await apiFetch<any>("/candidates/jobs/match/", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setResult(res);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 dark:text-white">Job Description Matching</h1>
        <p className="text-sm text-slate-500">
          Paste or select a Job Description to extract domain requirements and rank candidates objectively on verified evidence
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={(e) => runMatch(e)}
          className="lg:col-span-2 bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 p-5 space-y-3"
        >
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Optional Job Title (fill to save JD)..."
            className="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 text-xs"
          />
          <textarea
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            rows={5}
            className="w-full p-3.5 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 text-xs"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-navy-900 text-white text-xs font-semibold"
          >
            <Sparkles className="w-4 h-4 text-gold-400" />
            {loading ? "Matching Candidates..." : "Extract Requirements & Rank Candidates"}
          </button>
        </form>

        <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 p-5 space-y-2">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-gold-500" /> Saved Job Descriptions
          </h2>
          {savedJobs.map((j) => (
            <button
              key={j.id}
              onClick={() => {
                setRawText(j.raw_text);
                runMatch(undefined, j);
              }}
              className="w-full text-left p-3 rounded-lg border border-slate-200 dark:border-navy-700 hover:border-gold-500 text-xs"
            >
              <div className="font-semibold text-navy-900 dark:text-white">{j.title}</div>
              <div className="text-[11px] text-slate-500">{j.department} · {j.location}</div>
            </button>
          ))}
        </div>
      </div>

      {result && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 p-4 text-xs flex flex-wrap gap-4 items-center">
            <span><strong>Industry Focus:</strong> {result.extracted_requirements.industry_focus}</span>
            <span><strong>Min Exp:</strong> {result.extracted_requirements.min_experience_years} yrs</span>
            <span>
              <strong>Required Skills:</strong>{" "}
              {result.extracted_requirements.required_skills.map((s: any) => s.name).join(", ") || "None detected"}
            </span>
          </div>

          <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-navy-800 border-b border-slate-200 dark:border-navy-700">
                  <th className="p-3">Rank</th>
                  <th className="p-3">Candidate</th>
                  <th className="p-3">Classification</th>
                  <th className="p-3">Match Score</th>
                  <th className="p-3">Relevant Exp</th>
                  <th className="p-3">Matched Skills & Certs</th>
                  <th className="p-3">Missing Requirements</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                {result.matches.map((m: any, idx: number) => (
                  <tr key={m.candidate_id} className="hover:bg-slate-50 dark:hover:bg-navy-800/50">
                    <td className="p-3 font-bold">#{idx + 1}</td>
                    <td className="p-3">
                      <button
                        onClick={() => navigate(`/candidates/${m.candidate_id}`)}
                        className="font-semibold text-navy-900 dark:text-white hover:text-gold-600"
                      >
                        {m.full_name}
                      </button>
                      <div className="text-[11px] text-slate-500">{m.current_designation} · {m.current_company}</div>
                    </td>
                    <td className="p-3"><ClassificationBadge code={m.classification} /></td>
                    <td className="p-3 font-bold text-emerald-700 dark:text-emerald-400">{m.match_score}%</td>
                    <td className="p-3">{m.relevant_experience_years} yrs</td>
                    <td className="p-3">
                      <div className="flex flex-wrap gap-1">
                        {[...m.matched_skills, ...m.matched_certifications].map((s: string) => (
                          <span key={s} className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[10px]">
                            <Check className="w-2.5 h-2.5" /> {s}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="p-3">
                      {m.missing_requirements.slice(0, 4).map((miss: string) => (
                        <div key={miss} className="inline-flex items-center gap-0.5 mr-2 text-[11px] text-amber-700">
                          <X className="w-3 h-3" /> {miss}
                        </div>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
