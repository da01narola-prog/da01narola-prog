import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { apiFetch } from "../api/client";
import { CandidateDetail, HODItem } from "../types";

interface Props {
  candidateId: number;
  hods: HODItem[];
  onClose: () => void;
  onUpdated: () => void;
}

const fmtShortDate = (iso?: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
};

const fmtDateTime = (iso?: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return `${d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}, ${d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })}`;
};

export const CandidateDetailDrawer: React.FC<Props> = ({ candidateId, hods, onClose, onUpdated }) => {
  const navigate = useNavigate();
  const [cand, setCand] = useState<CandidateDetail | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [form, setForm] = useState<Record<string, any>>({});

  const load = async () => {
    const res = await apiFetch<CandidateDetail>(`/candidates/list/${candidateId}/`);
    setCand(res);
    setForm({
      full_name: res.full_name || "",
      phone: res.phone || "",
      email: res.email || "",
      manual_designation: res.manual_designation || res.current_designation || "",
      assigned_hod: res.assigned_hod || "",
      candidate_type: res.candidate_type || "",
      qualification: res.qualification || res.qualification_display || "",
      location: res.location || "",
      current_company: res.current_company || "",
      current_ctc: res.current_ctc || "",
      expected_ctc: res.expected_ctc || "",
      notice_period: res.notice_period || "",
      hr_status: res.hr_status || "NEW",
      skills: (res.skills_list || []).join(", "),
      interview_rating: res.interview_rating || "",
      interview_decision: res.interview_decision || "",
      interview_remark: res.interview_remark || "",
      hr_round_by: res.hr_round_by || "",
      hr_round_decision: res.hr_round_decision || "",
      offer_ctc: res.offer_ctc || "",
      joining_date_text: res.joining_date_text || "",
      hr_round_notes: res.hr_round_notes || "",
    });
  };

  useEffect(() => {
    load();
  }, [candidateId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch(`/candidates/list/${candidateId}/update_details/`, {
      method: "POST",
      body: JSON.stringify({
        ...form,
        assigned_hod: form.assigned_hod ? Number(form.assigned_hod) : null,
        interview_rating: form.interview_rating ? Number(form.interview_rating) : null,
      }),
    });
    setEditMode(false);
    await load();
    onUpdated();
  };

  const handleReopen = async () => {
    await apiFetch(`/candidates/list/${candidateId}/reopen/`, { method: "POST", body: "{}" });
    await load();
    onUpdated();
  };

  const handleDelete = async () => {
    if (!window.confirm("Delete this candidate record?")) return;
    await apiFetch(`/candidates/list/${candidateId}/soft-delete/`, {
      method: "POST",
      body: JSON.stringify({ reason: "HR deletion" }),
    });
    onUpdated();
    onClose();
  };

  if (!cand) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="bg-white dark:bg-navy-900 rounded-2xl p-6 max-w-2xl w-full text-sm text-slate-500">
          Loading candidate details...
        </div>
      </div>
    );
  }

  const isClosed = ["HIRED", "REJECTED", "ARCHIVED", "OFFERED"].includes(cand.hr_status);
  const latestIv = cand.interviews?.[0];
  const intDate = cand.interview_scheduled_at || latestIv?.scheduled_at;
  const intRating = cand.interview_rating ?? latestIv?.rating;
  const intRemark = cand.interview_remark || latestIv?.feedback;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-[#fffcf9] dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-2xl shadow-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto p-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2 className="text-2xl font-extrabold text-navy-900 dark:text-white">{cand.full_name}</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              {cand.manual_designation || cand.current_designation || cand.current_company || "Candidate"} ·{" "}
              <span className="font-semibold text-rose-700 dark:text-gold-400">● {cand.hr_status.replace(/_/g, " ")}</span>
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-navy-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        {editMode ? (
          <form onSubmit={handleSave} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-semibold text-slate-500">Candidate Name *</label>
                <input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-800" />
              </div>
              <div>
                <label className="font-semibold text-slate-500">Contact No (Mobile)</label>
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-800" />
              </div>
              <div>
                <label className="font-semibold text-slate-500">Email</label>
                <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-800" />
              </div>
              <div>
                <label className="font-semibold text-slate-500">Designation</label>
                <input value={form.manual_designation} onChange={(e) => setForm({ ...form, manual_designation: e.target.value })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-800" />
              </div>
              <div>
                <label className="font-semibold text-slate-500">HOD</label>
                <select value={form.assigned_hod} onChange={(e) => setForm({ ...form, assigned_hod: e.target.value })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-800">
                  <option value="">-- Select HOD --</option>
                  {hods.map((h) => <option key={h.id} value={h.id}>{h.name} ({h.department})</option>)}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-500">Qualification</label>
                <input value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-800" />
              </div>
              <div>
                <label className="font-semibold text-slate-500">Current CTC</label>
                <input value={form.current_ctc} onChange={(e) => setForm({ ...form, current_ctc: e.target.value })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-800" />
              </div>
              <div>
                <label className="font-semibold text-slate-500">Expected CTC</label>
                <input value={form.expected_ctc} onChange={(e) => setForm({ ...form, expected_ctc: e.target.value })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-800" />
              </div>
              <div>
                <label className="font-semibold text-slate-500">Notice Period</label>
                <input value={form.notice_period} onChange={(e) => setForm({ ...form, notice_period: e.target.value })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-800" />
              </div>
            </div>
            <div>
              <label className="font-semibold text-slate-500">Skills (comma-separated)</label>
              <input value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-800" />
            </div>
            <div>
              <label className="font-semibold text-slate-500">Interview Remark</label>
              <textarea rows={2} value={form.interview_remark} onChange={(e) => setForm({ ...form, interview_remark: e.target.value })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-800" />
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-navy-700">
              <button type="button" onClick={() => setEditMode(false)} className="px-3 py-1.5 rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-navy-900 text-white font-semibold">Save Details</button>
            </div>
          </form>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2 mb-5">
              <div className="bg-[#fdf2ec] dark:bg-navy-800 border-t-[3px] border-teal-600 p-3 rounded-b-lg">
                <div className="text-xs font-bold">Shortlisted</div>
                <div className="text-xs text-slate-500 mt-0.5">{fmtShortDate(cand.shortlisted_at)}</div>
              </div>
              <div className="bg-[#fdf2ec] dark:bg-navy-800 border-t-[3px] border-teal-600 p-3 rounded-b-lg">
                <div className="text-xs font-bold">Interview</div>
                <div className="text-xs text-slate-500 mt-0.5">{fmtShortDate(intDate)}</div>
              </div>
              <div className="bg-[#fdf2ec] dark:bg-navy-800 border-t-[3px] border-teal-600 p-3 rounded-b-lg">
                <div className="text-xs font-bold">HR round</div>
                <div className="text-xs text-slate-500 mt-0.5">{fmtShortDate(cand.hr_round_at)}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pb-4 text-xs">
              <div><div className="text-slate-500">Department</div><div className="font-bold mt-0.5">{cand.assigned_hod_department || "—"}</div></div>
              <div><div className="text-slate-500">HOD</div><div className="font-bold mt-0.5">{cand.assigned_hod_name || "—"}</div></div>
              <div><div className="text-slate-500">Type</div><div className="font-bold mt-0.5">{cand.candidate_type_display || "—"}</div></div>
              <div><div className="text-slate-500">Qualification</div><div className="font-bold mt-0.5">{cand.qualification_display || "—"}</div></div>
              <div><div className="text-slate-500">Mobile</div><div className="font-bold mt-0.5">{cand.phone || "—"}</div></div>
              <div><div className="text-slate-500">Email</div><div className="font-bold mt-0.5 break-all">{cand.email || "—"}</div></div>
              <div><div className="text-slate-500">Location</div><div className="font-bold mt-0.5">{cand.location || "—"}</div></div>
              <div><div className="text-slate-500">Source</div><div className="font-bold mt-0.5">{cand.source_name || "Portal"}</div></div>
              <div><div className="text-slate-500">Current CTC</div><div className="font-bold mt-0.5">{cand.current_ctc || "—"}</div></div>
              <div><div className="text-slate-500">Expected CTC</div><div className="font-bold mt-0.5">{cand.expected_ctc || "—"}</div></div>
              <div><div className="text-slate-500">Notice period</div><div className="font-bold mt-0.5">{cand.notice_period || "—"}</div></div>
              <div><div className="text-slate-500">Portal Date & Time</div><div className="font-bold mt-0.5">{fmtDateTime(cand.created_at)}</div></div>
            </div>

            <div className="border-t border-slate-200 dark:border-navy-700 py-3">
              <div className="text-xs font-bold mb-1.5">Skills</div>
              <div className="flex flex-wrap gap-1.5">
                {cand.skills_list.map((s) => (
                  <span key={s} className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-navy-800 border border-slate-200 dark:border-navy-700 text-[11px] font-semibold">
                    {s}
                  </span>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-200 dark:border-navy-700 py-3 text-xs">
              <div className="font-bold mb-1">Interview remark</div>
              <div className="text-slate-500 mb-1">
                {fmtShortDate(intDate)} · {cand.assigned_hod_name || "HOD"} {intRating ? `· ${"★".repeat(intRating)}${"☆".repeat(5 - intRating)}` : ""} {cand.interview_decision ? `· ${cand.interview_decision}` : ""}
              </div>
              <div>{intRemark || "No interview remark yet."}</div>
            </div>

            <div className="border-t border-slate-200 dark:border-navy-700 py-3 text-xs">
              <div className="font-bold mb-1">HR round</div>
              <div className="text-slate-500 mb-1">
                {fmtShortDate(cand.hr_round_at)} {cand.hr_round_by ? `· ${cand.hr_round_by}` : ""} {cand.hr_round_decision ? `· ${cand.hr_round_decision}` : ""} {cand.offer_ctc ? `· Offer ${cand.offer_ctc}` : ""} {cand.joining_date_text ? `· Joining ${cand.joining_date_text}` : ""}
              </div>
              <div>{cand.hr_round_notes || "No HR round notes yet."}</div>
            </div>

            <div className="border-t border-slate-200 dark:border-navy-700 py-3 text-xs">
              <div className="font-bold mb-2">History</div>
              {(cand.history || []).map((h, i) => (
                <div key={i} className="grid grid-cols-[120px_1fr] gap-3 py-1.5 border-b border-slate-100 dark:border-navy-800 last:border-none">
                  <span className="text-slate-500">{fmtShortDate(h.timestamp)}</span>
                  <span>{h.text}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-slate-200 dark:border-navy-700 text-xs">
              <button onClick={() => { onClose(); navigate(`/candidates/${cand.id}`); }} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-700 font-semibold">
                Full AI Breakdown & Resume ↗
              </button>
              <div className="flex items-center gap-2">
                {isClosed && (
                  <button onClick={handleReopen} className="px-4 py-2 rounded-lg border border-slate-300 font-bold">
                    Reopen
                  </button>
                )}
                <button onClick={() => setEditMode(true)} className="px-4 py-2 rounded-lg border border-slate-300 font-bold">
                  Edit details
                </button>
                <button onClick={handleDelete} className="px-4 py-2 rounded-lg border border-red-300 text-red-600 font-bold">
                  Delete
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
