import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileUp, MessageSquare, RefreshCw, Send } from "lucide-react";
import { apiFetch, getAccessToken } from "../api/client";
import { ClassificationBadge } from "../components/ClassificationBadge";
import { ScoreBadge } from "../components/ScoreBadge";

export const ResumeInboxPage: React.FC = () => {
  const navigate = useNavigate();
  const [messages, setMessages] = useState<any[]>([]);
  const [files, setFiles] = useState<FileList | null>(null);
  const [waFile, setWaFile] = useState<File | null>(null);
  const [waPhone, setWaPhone] = useState("+919820123456");
  const [waName, setWaName] = useState("Aarav Zaveri");
  const [waCaption, setWaCaption] = useState("Applying for Diamond Grader / Jewellery Specialist");
  const [statusMsg, setStatusMsg] = useState("");
  const [uploading, setUploading] = useState(false);

  const loadMessages = async () => {
    const res = await apiFetch<any>("/whatsapp/messages/");
    setMessages(res.results || res);
  };

  useEffect(() => {
    loadMessages();
  }, []);

  const handleManualUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!files || files.length === 0) return;
    setUploading(true);
    setStatusMsg("");
    try {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append("files", f));
      const resp = await fetch("/api/candidates/list/upload/", {
        method: "POST",
        headers: { Authorization: `Bearer ${getAccessToken()}` },
        body: fd,
      });
      const data = await resp.json();
      const errList = Array.isArray(data.errors)
        ? data.errors.map((x: any) => `${x.filename}: ${x.error}`).join("; ")
        : "";
      if (!resp.ok) throw new Error(data.detail || errList || "Upload failed");
      setStatusMsg(`Screened ${data.created.length} resume(s) successfully.${errList ? ` Failed: ${errList}` : ""}`);
      setFiles(null);
      if (data.created.length === 1) {
        navigate(`/candidates/${data.created[0].id}`);
      }
    } catch (err: any) {
      setStatusMsg(`Error: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleWaSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!waFile) return;
    setUploading(true);
    setStatusMsg("");
    try {
      const fd = new FormData();
      fd.append("file", waFile);
      fd.append("sender_phone", waPhone);
      fd.append("sender_name", waName);
      fd.append("caption", waCaption);
      const resp = await fetch("/api/whatsapp/simulate/", {
        method: "POST",
        headers: { Authorization: `Bearer ${getAccessToken()}` },
        body: fd,
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.detail || "Simulation failed");
      setStatusMsg(`WhatsApp resume processed! Candidate ID: ${data.candidate_code || data.candidate}`);
      setWaFile(null);
      await loadMessages();
    } catch (err: any) {
      setStatusMsg(`Error: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 dark:text-white">Resume Inbox & WhatsApp Automation</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Upload resumes directly or simulate an incoming Official WhatsApp Business Cloud API document message
        </p>
      </div>

      {statusMsg && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-navy-800 border border-gold-400/50 text-xs font-medium text-navy-900 dark:text-gold-400">
          {statusMsg}
        </div>
      )}

      {/* Free Public Candidate Portal Link */}
      <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 border-l-4 border-l-gold-500 p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <h2 className="text-sm font-bold text-navy-900 dark:text-white">
            Free Candidate Portal Link (For WhatsApp Business Auto-Greeting)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Share <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-navy-800">{window.location.origin}/apply/</code> in your free WhatsApp Business greeting so candidates submit resumes directly at $0 cost.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/apply/"
            target="_blank"
            rel="noreferrer"
            className="px-3 py-2 rounded-lg bg-gold-500 text-navy-950 text-xs font-semibold"
          >
            Open Portal
          </a>
          <button
            type="button"
            onClick={() => {
              const url = `${window.location.origin}/apply/`;
              navigator.clipboard?.writeText(url);
              setStatusMsg(`Copied portal link: ${url}`);
            }}
            className="px-3 py-2 rounded-lg bg-navy-900 text-white text-xs font-semibold"
          >
            Copy Link
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Direct Manual Upload */}
        <form
          onSubmit={handleManualUpload}
          className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 p-6 space-y-4 shadow-sm"
        >
          <div className="flex items-center gap-2 text-navy-900 dark:text-white font-semibold">
            <FileUp className="w-5 h-5 text-gold-500" />
            <span>Direct HR Resume Upload (PDF, DOCX, TXT, Scanned Image)</span>
          </div>
          <p className="text-xs text-slate-500">
            Supports multi-file upload. Runs PyMuPDF / python-docx / OCR extraction, prompt-injection check, and AI screening.
          </p>
          <input
            type="file"
            multiple
            accept=".pdf,.docx,.doc,.txt,.rtf,.png,.jpg,.jpeg,.webp,.bmp,.tif,.tiff"
            onChange={(e) => setFiles(e.target.files)}
            className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-slate-100 dark:file:bg-navy-800 file:font-semibold"
          />
          <button
            type="submit"
            disabled={uploading || !files?.length}
            className="px-4 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold disabled:opacity-50"
          >
            {uploading ? "Parsing & Screening..." : "Upload & Run AI Screening"}
          </button>
        </form>

        {/* Official WhatsApp Mock Simulator */}
        <form
          onSubmit={handleWaSimulate}
          className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 p-6 space-y-3 shadow-sm"
        >
          <div className="flex items-center gap-2 text-navy-900 dark:text-white font-semibold">
            <MessageSquare className="w-5 h-5 text-emerald-500" />
            <span>WhatsApp Business Webhook Simulator (Mock Mode)</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              value={waName}
              onChange={(e) => setWaName(e.target.value)}
              placeholder="Sender Name"
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 text-xs"
            />
            <input
              type="text"
              value={waPhone}
              onChange={(e) => setWaPhone(e.target.value)}
              placeholder="WhatsApp Phone (+91...)"
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 text-xs"
            />
          </div>
          <input
            type="text"
            value={waCaption}
            onChange={(e) => setWaCaption(e.target.value)}
            placeholder="Message Caption"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 text-xs"
          />
          <input
            type="file"
            accept=".pdf,.docx,.doc,.txt,.rtf,.png,.jpg,.jpeg,.webp,.bmp,.tif,.tiff"
            onChange={(e) => setWaFile(e.target.files?.[0] || null)}
            className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-emerald-50 dark:file:bg-navy-800 file:font-semibold"
          />
          <button
            type="submit"
            disabled={uploading || !waFile}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            Simulate Incoming WhatsApp Resume
          </button>
        </form>
      </div>

      {/* WhatsApp Processing Log */}
      <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-navy-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-navy-900 dark:text-white">WhatsApp Incoming Document Log</h2>
          <button onClick={loadMessages} className="text-xs text-gold-600 flex items-center gap-1">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-navy-800 border-b border-slate-200 dark:border-navy-700 text-slate-600 dark:text-slate-300">
                <th className="p-3">WA Message ID</th>
                <th className="p-3">Sender</th>
                <th className="p-3">Attachment</th>
                <th className="p-3">Status</th>
                <th className="p-3">Candidate</th>
                <th className="p-3">Classification & Score</th>
                <th className="p-3">Received</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
              {messages.map((m) => (
                <tr key={m.id}>
                  <td className="p-3 font-mono text-[11px]">{m.wa_message_id}</td>
                  <td className="p-3">
                    <div className="font-medium">{m.sender_name || "Applicant"}</div>
                    <div className="text-[11px] text-slate-500">{m.sender_phone}</div>
                  </td>
                  <td className="p-3">{m.original_filename || "—"}</td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 text-[11px] font-medium">
                      {m.processing_status} {m.is_mock ? "(Mock)" : ""}
                    </span>
                  </td>
                  <td className="p-3">
                    {m.candidate ? (
                      <button
                        onClick={() => navigate(`/candidates/${m.candidate}`)}
                        className="font-semibold text-gold-600 hover:underline"
                      >
                        {m.candidate_name} ({m.candidate_code})
                      </button>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="p-3">
                    {m.classification ? (
                      <div className="flex items-center gap-2">
                        <ClassificationBadge code={m.classification} />
                        <ScoreBadge score={m.ai_score || 0} />
                      </div>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="p-3 text-[11px] text-slate-500">
                    {new Date(m.received_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
