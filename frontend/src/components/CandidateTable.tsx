import React from "react";
import { useNavigate } from "react-router-dom";
import { Download, Eye, GitCompare } from "lucide-react";
import { apiDownload } from "../api/client";
import { CandidateListItem } from "../types";
import { ClassificationBadge } from "./ClassificationBadge";
import { ScoreBadge } from "./ScoreBadge";

interface CandidateTableProps {
  candidates: CandidateListItem[];
  selectedIds: number[];
  onToggleSelect: (id: number) => void;
  onCompareSelected: () => void;
}

export const CandidateTable: React.FC<CandidateTableProps> = ({
  candidates,
  selectedIds,
  onToggleSelect,
  onCompareSelected,
}) => {
  const navigate = useNavigate();

  return (
    <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 shadow-sm overflow-hidden">
      {selectedIds.length >= 2 && (
        <div className="px-4 py-2.5 bg-amber-50 dark:bg-navy-800 border-b border-amber-200 dark:border-navy-700 flex items-center justify-between">
          <span className="text-xs font-medium text-navy-900 dark:text-gold-400">
            {selectedIds.length} candidates selected
          </span>
          <button
            onClick={onCompareSelected}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800"
          >
            <GitCompare className="w-3.5 h-3.5" />
            Compare Selected
          </button>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 dark:bg-navy-800 border-b border-slate-200 dark:border-navy-700 text-slate-600 dark:text-slate-300 uppercase tracking-wider">
              <th className="p-3 w-8"></th>
              <th className="p-3">ID</th>
              <th className="p-3">Candidate</th>
              <th className="p-3">Contact</th>
              <th className="p-3">Current Role & Company</th>
              <th className="p-3">Exp (Tot / Dia / Jew)</th>
              <th className="p-3">Skills</th>
              <th className="p-3">Classification</th>
              <th className="p-3">AI Score</th>
              <th className="p-3">Source</th>
              <th className="p-3">Status</th>
              <th className="p-3">Received</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
            {candidates.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50/80 dark:hover:bg-navy-800/50 transition">
                <td className="p-3">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(c.id)}
                    onChange={() => onToggleSelect(c.id)}
                    className="rounded border-slate-300 text-gold-600 focus:ring-gold-500"
                  />
                </td>
                <td className="p-3 font-mono text-[11px] text-slate-500">{c.candidate_code}</td>
                <td className="p-3">
                  <button
                    onClick={() => navigate(`/candidates/${c.id}`)}
                    className="font-semibold text-navy-900 dark:text-white hover:text-gold-600 text-left"
                  >
                    {c.full_name}
                  </button>
                  <div className="text-[11px] text-slate-500">{c.location || "—"}</div>
                </td>
                <td className="p-3 text-slate-600 dark:text-slate-300">
                  <div>{c.phone || "—"}</div>
                  <div className="text-[11px] text-slate-500">{c.email || "—"}</div>
                </td>
                <td className="p-3">
                  <div className="font-medium text-slate-800 dark:text-slate-200">{c.current_designation || "—"}</div>
                  <div className="text-[11px] text-slate-500">{c.current_company || "—"}</div>
                </td>
                <td className="p-3 font-medium">
                  {c.total_experience_years}y /{" "}
                  <span className="text-sky-600 dark:text-sky-400">{c.diamond_experience_years}y</span> /{" "}
                  <span className="text-gold-600 dark:text-gold-400">{c.jewellery_experience_years}y</span>
                </td>
                <td className="p-3 max-w-[200px]">
                  <div className="flex flex-wrap gap-1">
                    {c.skills_list.slice(0, 4).map((sk) => (
                      <span
                        key={sk}
                        className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-navy-800 text-slate-700 dark:text-slate-300 text-[10px]"
                      >
                        {sk}
                      </span>
                    ))}
                    {c.skills_list.length > 4 && (
                      <span className="text-[10px] text-slate-400">+{c.skills_list.length - 4}</span>
                    )}
                  </div>
                </td>
                <td className="p-3">
                  <ClassificationBadge code={c.effective_classification} />
                </td>
                <td className="p-3">
                  <ScoreBadge score={c.ai_screening_score} confidence={c.screening_confidence} />
                </td>
                <td className="p-3 text-[11px] text-slate-600 dark:text-slate-300">{c.source_name}</td>
                <td className="p-3">
                  <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-navy-800 text-[11px] font-medium">
                    {c.hr_status}
                  </span>
                </td>
                <td className="p-3 text-[11px] text-slate-500">
                  {new Date(c.created_at).toLocaleDateString()}
                </td>
                <td className="p-3 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      onClick={() => navigate(`/candidates/${c.id}`)}
                      className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-navy-800 text-navy-900 dark:text-slate-200"
                      title="View Profile"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    {c.primary_resume_id && (
                      <button
                        onClick={() =>
                          apiDownload(
                            `/api/candidates/list/${c.id}/resumes/${c.primary_resume_id}/download/`,
                            c.primary_resume_filename || "resume.pdf"
                          )
                        }
                        className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-navy-800 text-gold-600"
                        title="Download Original Resume"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {candidates.length === 0 && (
              <tr>
                <td colSpan={13} className="p-8 text-center text-slate-500">
                  No candidates match the selected filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
