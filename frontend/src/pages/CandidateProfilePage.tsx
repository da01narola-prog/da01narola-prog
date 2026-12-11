import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  Award,
  Briefcase,
  CalendarPlus,
  Download,
  FileText,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { apiDownload, apiFetch, getAccessToken } from "../api/client";
import { ClassificationBadge } from "../components/ClassificationBadge";
import { ScoreBadge } from "../components/ScoreBadge";
import { CandidateDetail } from "../types";

export const CandidateProfilePage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [cand, setCand] = useState<CandidateDetail | null>(null);
  const [noteText, setNoteText] = useState("");
  const [overrideCls, setOverrideCls] = useState("");
  const [overrideReason, setOverrideReason] = useState("");
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [showCompareView, setShowCompareView] = useState(true);

  const loadCandidate = async () => {
    const data = await apiFetch<CandidateDetail>(`/candidates/list/${id}/`);
    setCand(data);
    setOverrideCls(data.effective_classification);
    const primary = data.resumes.find((r) => r.is_primary) || data.resumes[0];
    if (primary && (primary.mime_type === "application/pdf" || primary.mime_type?.startsWith("image/"))) {
      fetch(primary.preview_url, {
        headers: { Authorization: `Bearer ${getAccessToken()}` },
      })
        .then((r) => {
          if (!r.ok) throw new Error("Preview unavailable");
          return r.blob();
        })
        .then((b) => setPreviewBlobUrl(URL.createObjectURL(b)))
        .catch(() => {});
    }
  };

  useEffect(() => {
    loadCandidate();
    return () => {
      if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
    };
  }, [id]);

  if (!cand) return <div className="p-8 text-sm text-slate-500">Loading candidate profile...</div>;

  const latestScreening = cand.screening_results[0];
  const primaryResume = cand.resumes.find((r) => r.is_primary) || cand.resumes[0];

  const handleStatusChange = async (hr_status: string) => {
    await apiFetch(`/candidates/list/${cand.id}/update_status/`, {
      method: "POST",
      body: JSON.stringify({ hr_status }),
    });
    loadCandidate();
  };

  const handleOverride = async () => {
    await apiFetch(`/candidates/list/${cand.id}/override_classification/`, {
      method: "POST",
      body: JSON.stringify({ classification: overrideCls, reason: overrideReason }),
    });
    setOverrideReason("");
    loadCandidate();
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    await apiFetch(`/candidates/list/${cand.id}/notes/`, {
      method: "POST",
      body: JSON.stringify({ note: noteText }),
    });
    setNoteText("");
    loadCandidate();
  };

  const handleScheduleInterview = async () => {
    const tomorrow = new Date(Date.now() + 86400000).toISOString();
    await apiFetch("/candidates/interviews/", {
      method: "POST",
      body: JSON.stringify({
        candidate: cand.id,
        stage: "TECHNICAL_GEMOLOGY",
        scheduled_at: tomorrow,
        mode: "VIDEO",
        status: "SCHEDULED",
      }),
    });
    loadCandidate();
  };

  const handleSoftDelete = async () => {
    if (!confirm("Delete this candidate record and log the retention action?")) return;
    await apiFetch(`/candidates/list/${cand.id}/soft-delete/`, {
      method: "POST",
      body: JSON.stringify({ reason: "HR deletion request" }),
    });
    navigate("/candidates");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 p-6 shadow-sm flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-navy-800">{cand.candidate_code}</span>
            <ClassificationBadge code={cand.effective_classification} />
            <ScoreBadge score={cand.ai_screening_score} confidence={cand.screening_confidence} />
          </div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white mt-2">{cand.full_name}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {cand.current_designation || "Role N/A"} {cand.current_company ? `at ${cand.current_company}` : ""} ·{" "}
            {cand.location || "Location N/A"}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {cand.phone || "No phone"} · {cand.email || "No email"} · Source: {cand.source_name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={cand.hr_status}
            onChange={(e) => handleStatusChange(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 text-xs font-semibold"
          >
            <option value="NEW">New</option>
            <option value="SCREENED">Screened</option>
            <option value="UNDER_REVIEW">Under Review</option>
            <option value="SHORTLISTED">Shortlisted</option>
            <option value="INTERVIEW_SCHEDULED">Interview Scheduled</option>
            <option value="OFFERED">Offered</option>
            <option value="HIRED">Hired</option>
            <option value="REJECTED">Rejected</option>
          </select>

          <button
            onClick={handleScheduleInterview}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-navy-900 text-white text-xs font-semibold"
          >
            <CalendarPlus className="w-3.5 h-3.5 text-gold-400" /> Schedule Interview
          </button>

          <button
            onClick={() => apiFetch(`/candidates/list/${cand.id}/rescreen/`, { method: "POST" }).then(loadCandidate)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-700 text-xs font-semibold"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Re-Screen
          </button>

          {primaryResume && (
            <button
              onClick={() => apiDownload(primaryResume.download_url, primaryResume.original_filename)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gold-500 text-navy-950 text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" /> Download Resume
            </button>
          )}

          <button
            onClick={handleSoftDelete}
            className="p-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
            title="Delete Candidate (Retention Workflow)"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Prompt Injection Warning if triggered */}
      {latestScreening?.prompt_injection_detected && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>
            <strong>Security Notice:</strong> Suspicious prompt-injection text was detected and neutralized during parsing:{" "}
            {latestScreening.prompt_injection_notes}
          </span>
        </div>
      )}

      {/* Experience Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-navy-900 p-4 rounded-xl border border-slate-200 dark:border-navy-700">
          <p className="text-xs text-slate-500">Total Experience</p>
          <p className="text-xl font-bold">{cand.total_experience_years} yrs</p>
        </div>
        <div className="bg-white dark:bg-navy-900 p-4 rounded-xl border border-slate-200 dark:border-navy-700">
          <p className="text-xs text-slate-500">Diamond Industry Exp</p>
          <p className="text-xl font-bold text-sky-600">{cand.diamond_experience_years} yrs</p>
        </div>
        <div className="bg-white dark:bg-navy-900 p-4 rounded-xl border border-slate-200 dark:border-navy-700">
          <p className="text-xs text-slate-500">Jewellery Industry Exp</p>
          <p className="text-xl font-bold text-gold-600">{cand.jewellery_experience_years} yrs</p>
        </div>
        <div className="bg-white dark:bg-navy-900 p-4 rounded-xl border border-slate-200 dark:border-navy-700">
          <p className="text-xs text-slate-500">Diamond Relevance</p>
          <p className="text-xl font-bold">{cand.diamond_relevance_score}%</p>
        </div>
        <div className="bg-white dark:bg-navy-900 p-4 rounded-xl border border-slate-200 dark:border-navy-700">
          <p className="text-xs text-slate-500">Jewellery Relevance</p>
          <p className="text-xl font-bold">{cand.jewellery_relevance_score}%</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 cols: AI Analysis, Employment, Skills, Certs, Education */}
        <div className="lg:col-span-2 space-y-6">
          {/* AI Explainable Scoring */}
          {latestScreening && (
            <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-navy-900 dark:text-white">
                  Explainable AI Screening Breakdown ({latestScreening.model_used})
                </h2>
                <span className="text-xs text-slate-500">{cand.hr_review_recommendation}</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">{cand.classification_reason}</p>

              <div className="grid grid-cols-5 gap-2 text-center text-xs">
                {[
                  ["Experience", latestScreening.experience_points, 40],
                  ["Skills", latestScreening.skills_points, 25],
                  ["Responsibilities", latestScreening.responsibilities_points, 20],
                  ["Certifications", latestScreening.certifications_points, 10],
                  ["Achievements", latestScreening.achievements_points, 5],
                ].map(([label, val, max]) => (
                  <div key={String(label)} className="p-2.5 rounded-lg bg-slate-50 dark:bg-navy-800">
                    <div className="text-[11px] text-slate-500">{label}</div>
                    <div className="font-bold text-sm mt-0.5">
                      {val} / {max}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <h3 className="font-semibold mb-1.5 text-emerald-700 dark:text-emerald-400">Evidence Extracted</h3>
                  <ul className="space-y-1 list-disc pl-4 text-slate-600 dark:text-slate-300">
                    {latestScreening.evidence.map((ev, i) => (
                      <li key={i}>{ev}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="font-semibold mb-1.5 text-amber-700 dark:text-amber-400 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> Missing / Verify
                  </h3>
                  <ul className="space-y-1 list-disc pl-4 text-slate-600 dark:text-slate-300">
                    {latestScreening.missing_information.length ? (
                      latestScreening.missing_information.map((m, i) => <li key={i}>{m}</li>)
                    ) : (
                      <li>No critical gaps detected</li>
                    )}
                  </ul>
                </div>
              </div>

              {/* Recruiter Override */}
              <div className="pt-3 border-t border-slate-100 dark:border-navy-800 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold">HR Classification Override:</span>
                <select
                  value={overrideCls}
                  onChange={(e) => setOverrideCls(e.target.value)}
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800"
                >
                  <option value="A_DIAMOND">A · Diamond Industry</option>
                  <option value="B_JEWELLERY">B · Jewellery Industry</option>
                  <option value="C_BOTH">C · Both Industries</option>
                  <option value="D_KNOWLEDGE">D · Diamond Knowledge</option>
                  <option value="E_POTENTIAL">E · Potential (Verify)</option>
                  <option value="F_NON_RELEVANT">F · Non-Relevant</option>
                </select>
                <input
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="Override justification..."
                  className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800"
                />
                <button
                  onClick={handleOverride}
                  className="px-3 py-1.5 rounded bg-navy-900 text-white font-semibold"
                >
                  Save Override
                </button>
              </div>
            </div>
          )}

          {/* Employment History */}
          <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 p-5 space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-gold-500" /> Employment History
            </h2>
            {cand.employment_history.map((job) => (
              <div key={job.id} className="p-3.5 rounded-lg bg-slate-50 dark:bg-navy-800 border border-slate-200 dark:border-navy-700 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-navy-900 dark:text-white">
                    {job.designation} — {job.company_name}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white dark:bg-navy-900 border text-[11px]">
                    {job.industry_type} · {job.duration_months} mos
                  </span>
                </div>
                <p className="text-slate-500 mt-0.5">
                  {job.start_date_text} – {job.end_date_text}
                </p>
                {job.responsibilities && <p className="mt-2 whitespace-pre-line text-slate-700 dark:text-slate-300">{job.responsibilities}</p>}
              </div>
            ))}
          </div>

          {/* Skills & Certifications */}
          <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 p-5 space-y-4">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Award className="w-4 h-4 text-gold-500" /> Skills, Certifications & Education
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {cand.skills.map((s) => (
                <span key={s.id} className="px-2.5 py-1 rounded-full text-xs bg-amber-50 dark:bg-navy-800 border border-gold-300/60">
                  {s.skill_name} <span className="text-[10px] text-slate-500">({s.category})</span>
                </span>
              ))}
            </div>
            {cand.certifications.length > 0 && (
              <div className="text-xs space-y-1">
                <p className="font-semibold">Certifications:</p>
                {cand.certifications.map((c) => (
                  <p key={c.id}>• {c.name} — {c.issuing_body} {c.year}</p>
                ))}
              </div>
            )}
            {cand.education.length > 0 && (
              <div className="text-xs space-y-1">
                <p className="font-semibold">Education:</p>
                {cand.education.map((e) => (
                  <p key={e.id}>• {e.degree || e.institution} {e.graduation_year}</p>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Col: WhatsApp Source, HR Notes, Interviews, History */}
        <div className="space-y-6">
          {cand.whatsapp_messages.length > 0 && (
            <div className="bg-white dark:bg-navy-900 rounded-xl border border-emerald-200 dark:border-navy-700 p-5 space-y-2 text-xs">
              <h3 className="font-bold flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <MessageSquare className="w-4 h-4" /> Source WhatsApp Message
              </h3>
              {cand.whatsapp_messages.map((m) => (
                <div key={m.id} className="space-y-1">
                  <p><strong>From:</strong> {m.sender_name} ({m.sender_phone})</p>
                  <p><strong>Caption:</strong> {m.caption || "—"}</p>
                  <p><strong>Attachment:</strong> {m.original_filename}</p>
                  <p className="text-slate-500">ID: {m.wa_message_id}</p>
                </div>
              ))}
            </div>
          )}

          {/* HR Notes */}
          <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 p-5 space-y-3">
            <h3 className="text-sm font-bold">HR Notes</h3>
            <form onSubmit={handleAddNote} className="space-y-2">
              <textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                rows={3}
                placeholder="Add recruiter verification note..."
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 text-xs"
              />
              <button className="px-3 py-1.5 rounded-lg bg-navy-900 text-white text-xs font-semibold">
                Save Note
              </button>
            </form>
            <div className="space-y-2 text-xs">
              {cand.notes.map((n) => (
                <div key={n.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-navy-800">
                  <p>{n.note}</p>
                  <p className="text-[10px] text-slate-500 mt-1">
                    {n.author_name} · {new Date(n.created_at).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Screening History */}
          <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 p-5 space-y-2 text-xs">
            <h3 className="text-sm font-bold">Screening Audit History</h3>
            {cand.screening_results.map((sr) => (
              <div key={sr.id} className="p-2.5 rounded bg-slate-50 dark:bg-navy-800">
                <div className="font-semibold">
                  {sr.total_score}/100 · {sr.classification}
                </div>
                <div className="text-[11px] text-slate-500">
                  {sr.analysis_mode} ({sr.model_used}) · {new Date(sr.created_at).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Original Resume Preview & Side-by-Side Text Comparison */}
      {primaryResume && (
        <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <FileText className="w-4 h-4 text-gold-500" /> Original Resume vs. Extracted Text ({primaryResume.extraction_method})
            </h2>
            <button
              onClick={() => setShowCompareView((s) => !s)}
              className="text-xs text-gold-600 font-semibold"
            >
              {showCompareView ? "Hide Side-by-Side" : "Show Side-by-Side"}
            </button>
          </div>

          {showCompareView && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="border border-slate-200 dark:border-navy-700 rounded-lg overflow-hidden h-[520px] bg-slate-100">
                {previewBlobUrl ? (
                  primaryResume.mime_type?.startsWith("image/") ? (
                    <img src={previewBlobUrl} alt="Resume Preview" className="w-full h-full object-contain" />
                  ) : (
                    <iframe src={previewBlobUrl} title="Resume PDF Preview" className="w-full h-full" />
                  )
                ) : (
                  <div className="p-6 text-xs text-slate-500">
                    Inline PDF preview is available for PDF files. Use Download Resume for {primaryResume.original_filename}.
                  </div>
                )}
              </div>
              <pre className="border border-slate-200 dark:border-navy-700 rounded-lg p-4 h-[520px] overflow-y-auto text-xs whitespace-pre-wrap bg-slate-50 dark:bg-navy-800">
                {primaryResume.extracted_text}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
