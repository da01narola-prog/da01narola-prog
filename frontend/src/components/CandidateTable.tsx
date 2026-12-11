import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Download, Eye, GitCompare, Pencil, X } from "lucide-react";
import { apiDownload } from "../api/client";
import { CandidateListItem, HODItem } from "../types";
import { ClassificationBadge } from "./ClassificationBadge";
import { ScoreBadge } from "./ScoreBadge";

interface CandidateTableProps {
  candidates: CandidateListItem[];
  hods?: HODItem[];
  selectedIds: number[];
  onToggleSelect: (id: number) => void;
  onCompareSelected: () => void;
  onAssignHrField?: (candId: number, payload: { manual_designation?: string; assigned_hod?: number | null }) => void;
  onUpdateDetails?: (candId: number, payload: Record<string, any>) => void;
  onOpenDetail?: (candId: number) => void;
}

const fmtPortalDate = (iso: string) => {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

const fmtPortalTime = (iso: string) => {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "" : d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
};

export const CandidateTable: React.FC<CandidateTableProps> = ({
  candidates,
  hods = [],
  selectedIds,
  onToggleSelect,
  onCompareSelected,
  onAssignHrField,
  onUpdateDetails,
  onOpenDetail,
}) => {
  const navigate = useNavigate();
  const [editingNameId, setEditingNameId] = useState<number | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [editingSkillsId, setEditingSkillsId] = useState<number | null>(null);
  const [skillsDraft, setSkillsDraft] = useState("");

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
              <th className="p-3">Candidate Name</th>
              <th className="p-3">Contact No & Email</th>
              <th className="p-3">Role & Company</th>
              <th className="p-3">Manual Designation</th>
              <th className="p-3">HOD / Interviewer</th>
              <th className="p-3">Exp (Tot / Dia / Jew)</th>
              <th className="p-3">Skills (Editable)</th>
              <th className="p-3">Classification</th>
              <th className="p-3">AI Score</th>
              <th className="p-3">Portal Date & Time</th>
              <th className="p-3">Status</th>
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
                <td className="p-3 min-w-[170px]">
                  {editingNameId === c.id ? (
                    <div className="flex items-center gap-1">
                      <input
                        value={nameDraft}
                        onChange={(e) => setNameDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && nameDraft.trim() && onUpdateDetails) {
                            onUpdateDetails(c.id, { full_name: nameDraft.trim() });
                            setEditingNameId(null);
                          } else if (e.key === "Escape") {
                            setEditingNameId(null);
                          }
                        }}
                        className="w-32 px-2 py-1 rounded border border-gold-500 bg-white dark:bg-navy-800 text-xs"
                        autoFocus
                      />
                      <button
                        onClick={() => {
                          if (nameDraft.trim() && onUpdateDetails) {
                            onUpdateDetails(c.id, { full_name: nameDraft.trim() });
                          }
                          setEditingNameId(null);
                        }}
                        className="p-1 rounded bg-navy-900 text-white"
                      >
                        <Check className="w-3 h-3" />
                      </button>
                      <button onClick={() => setEditingNameId(null)} className="p-1 rounded border border-slate-200">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => (onOpenDetail ? onOpenDetail(c.id) : navigate(`/candidates/${c.id}`))}
                        className="font-semibold text-navy-900 dark:text-white hover:text-gold-600 text-left underline decoration-gold-500/50 underline-offset-2"
                      >
                        {c.full_name}
                      </button>
                      <button
                        onClick={() => {
                          setEditingNameId(c.id);
                          setNameDraft(c.full_name);
                        }}
                        className="p-1 rounded hover:bg-slate-100 dark:hover:bg-navy-800 text-slate-400 hover:text-slate-700"
                        title="Edit Candidate Name"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  <div className="text-[11px] text-slate-500">{c.location || "—"}</div>
                </td>
                <td className="p-3 min-w-[155px] text-slate-600 dark:text-slate-300">
                  <input
                    defaultValue={c.phone || ""}
                    placeholder="Enter contact no..."
                    onBlur={(e) => {
                      if (e.target.value !== (c.phone || "") && onUpdateDetails) {
                        onUpdateDetails(c.id, { phone: e.target.value });
                      }
                    }}
                    className="w-36 px-2 py-1 rounded border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 text-xs font-semibold mb-1"
                  />
                  <div className="text-[11px] text-slate-500">{c.email || "—"}</div>
                </td>
                <td className="p-3">
                  <div className="font-medium text-slate-800 dark:text-slate-200">{c.current_designation || "—"}</div>
                  <div className="text-[11px] text-slate-500">{c.current_company || "—"}</div>
                </td>
                <td className="p-3">
                  <input
                    defaultValue={c.manual_designation || ""}
                    placeholder="Write designation..."
                    onBlur={(e) => {
                      if (e.target.value !== (c.manual_designation || "") && onAssignHrField) {
                        onAssignHrField(c.id, { manual_designation: e.target.value });
                      }
                    }}
                    className="w-36 px-2 py-1 rounded border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 text-xs"
                  />
                </td>
                <td className="p-3">
                  <select
                    value={c.assigned_hod || ""}
                    onChange={(e) =>
                      onAssignHrField &&
                      onAssignHrField(c.id, { assigned_hod: e.target.value ? Number(e.target.value) : null })
                    }
                    className="w-48 px-2 py-1 rounded border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 text-xs"
                  >
                    <option value="">-- Select HOD --</option>
                    {hods.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} — {h.department}
                        {h.reporting_manager ? ` (Mgr: ${h.reporting_manager})` : ""}
                      </option>
                    ))}
                  </select>
                  {c.assigned_hod_name && (
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {c.assigned_hod_department}
                      {c.assigned_hod_reporting_manager ? ` · Mgr: ${c.assigned_hod_reporting_manager}` : ""}
                    </div>
                  )}
                </td>
                <td className="p-3 font-medium whitespace-nowrap">
                  {c.total_experience_years}y /{" "}
                  <span className="text-sky-600 dark:text-sky-400">{c.diamond_experience_years}y</span> /{" "}
                  <span className="text-gold-600 dark:text-gold-400">{c.jewellery_experience_years}y</span>
                </td>
                <td className="p-3 min-w-[200px] max-w-[240px]">
                  {editingSkillsId === c.id ? (
                    <div className="space-y-1">
                      <input
                        value={skillsDraft}
                        onChange={(e) => setSkillsDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && onUpdateDetails) {
                            onUpdateDetails(c.id, { skills: skillsDraft });
                            setEditingSkillsId(null);
                          } else if (e.key === "Escape") {
                            setEditingSkillsId(null);
                          }
                        }}
                        placeholder="Comma-separated skills..."
                        className="w-full px-2 py-1 rounded border border-gold-500 bg-white dark:bg-navy-800 text-xs"
                        autoFocus
                      />
                      <div className="flex gap-1">
                        <button
                          onClick={() => {
                            if (onUpdateDetails) onUpdateDetails(c.id, { skills: skillsDraft });
                            setEditingSkillsId(null);
                          }}
                          className="px-2 py-0.5 rounded bg-navy-900 text-white text-[10px] font-semibold"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setEditingSkillsId(null)}
                          className="px-2 py-0.5 rounded border border-slate-200 text-[10px]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1">
                      {c.skills_list.slice(0, 6).map((sk) => (
                        <span
                          key={sk}
                          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-navy-800 text-slate-700 dark:text-slate-300 text-[10px]"
                        >
                          {sk}
                        </span>
                      ))}
                      <button
                        onClick={() => {
                          setEditingSkillsId(c.id);
                          setSkillsDraft((c.skills_list || []).join(", "));
                        }}
                        className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-navy-700 text-[10px] text-slate-500 hover:text-navy-900"
                      >
                        ✎ Skills
                      </button>
                    </div>
                  )}
                </td>
                <td className="p-3">
                  <ClassificationBadge code={c.effective_classification} />
                </td>
                <td className="p-3">
                  <ScoreBadge score={c.ai_screening_score} confidence={c.screening_confidence} />
                </td>
                <td className="p-3 whitespace-nowrap text-[11px] text-slate-600 dark:text-slate-300">
                  <div className="font-semibold">{fmtPortalDate(c.created_at)}</div>
                  <div className="text-[10px] text-slate-500">
                    {fmtPortalTime(c.created_at)} · {c.source_name || "Portal"}
                  </div>
                </td>
                <td className="p-3">
                  <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-navy-800 text-[11px] font-medium">
                    {c.hr_status}
                  </span>
                </td>
                <td className="p-3 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      onClick={() => (onOpenDetail ? onOpenDetail(c.id) : navigate(`/candidates/${c.id}`))}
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
                <td colSpan={14} className="p-8 text-center text-slate-500">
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
