import React, { useEffect, useState } from "react";
import { Plus, Save, Shield, Trash2 } from "lucide-react";
import { apiFetch } from "../api/client";
import { ScoringConfig, SkillTaxonomyItem } from "../types";

export const SettingsPage: React.FC = () => {
  const [skills, setSkills] = useState<SkillTaxonomyItem[]>([]);
  const [config, setConfig] = useState<ScoringConfig | null>(null);
  const [sysStatus, setSysStatus] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [newSkill, setNewSkill] = useState({ name: "", category: "DIAMOND", sub_category: "Technical", weight: 1.5 });
  const [msg, setMsg] = useState("");

  const loadAll = async () => {
    const [sk, cfg, st] = await Promise.all([
      apiFetch<any>("/taxonomy/skills/?page_size=200"),
      apiFetch<ScoringConfig>("/taxonomy/scoring-config/active/"),
      apiFetch<any>("/screening/status/"),
    ]);
    setSkills(sk.results || sk);
    setConfig(cfg);
    setSysStatus(st);
    apiFetch<any>("/candidates/audit-logs/").then((d) => setAuditLogs(d.results || d)).catch(() => {});
  };

  useEffect(() => {
    loadAll();
  }, []);

  const addSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSkill.name.trim()) return;
    await apiFetch("/taxonomy/skills/", {
      method: "POST",
      body: JSON.stringify(newSkill),
    });
    setNewSkill({ name: "", category: "DIAMOND", sub_category: "Technical", weight: 1.5 });
    setMsg("Skill added to taxonomy.");
    loadAll();
  };

  const deleteSkill = async (id: number) => {
    await apiFetch(`/taxonomy/skills/${id}/`, { method: "DELETE" });
    loadAll();
  };

  const saveConfig = async () => {
    if (!config) return;
    try {
      await apiFetch(`/taxonomy/scoring-config/${config.id}/`, {
        method: "PATCH",
        body: JSON.stringify(config),
      });
      setMsg("Scoring configuration & AI model updated.");
    } catch (err: any) {
      setMsg(`Error: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 dark:text-white">System Settings & Industry Taxonomy</h1>
        <p className="text-sm text-slate-500">Manage diamond & jewellery skill keywords, scoring weights, OpenAI model, and audit logs</p>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-amber-50 dark:bg-navy-800 border border-gold-400 text-xs font-semibold">{msg}</div>
      )}

      {/* Integration Status */}
      {sysStatus && (
        <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 p-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <p className="text-slate-500">AI Screening Mode</p>
            <p className="font-bold text-navy-900 dark:text-white mt-0.5">{sysStatus.active_model}</p>
          </div>
          <div>
            <p className="text-slate-500">WhatsApp Business Cloud API</p>
            <p className="font-bold mt-0.5">
              {sysStatus.whatsapp_mock_mode ? "Mock Mode (Simulator Active)" : "Live Meta Cloud API"}
            </p>
          </div>
          <div>
            <p className="text-slate-500">OCR Engine Path</p>
            <p className="font-mono text-[11px] mt-0.5">{sysStatus.ocr_tesseract_cmd}</p>
          </div>
        </div>
      )}

      {/* Configurable Scoring Weights */}
      {config && (
        <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 p-5 space-y-4">
          <h2 className="text-sm font-bold">Smart Screening Weights (must sum to 100) & OpenAI Model</h2>
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3 text-xs">
            {[
              ["experience_weight", "Experience (40)"],
              ["skills_weight", "Skills (25)"],
              ["responsibilities_weight", "Responsibilities (20)"],
              ["certifications_weight", "Certifications (10)"],
              ["achievements_weight", "Achievements (5)"],
            ].map(([field, label]) => (
              <div key={field}>
                <label className="block text-[11px] text-slate-500 mb-1">{label}</label>
                <input
                  type="number"
                  value={(config as any)[field]}
                  onChange={(e) => setConfig({ ...config, [field]: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800"
                />
              </div>
            ))}
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">OpenAI Model</label>
              <input
                value={config.openai_model}
                onChange={(e) => setConfig({ ...config, openai_model: e.target.value })}
                className="w-full px-3 py-2 rounded border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800"
              />
            </div>
          </div>
          <button
            onClick={saveConfig}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-navy-900 text-white text-xs font-semibold"
          >
            <Save className="w-3.5 h-3.5 text-gold-400" /> Save Scoring Configuration
          </button>
        </div>
      )}

      {/* Configurable Skill Taxonomy */}
      <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 p-5 space-y-4">
        <h2 className="text-sm font-bold">Configurable Industry Knowledge Taxonomy ({skills.length} keywords)</h2>
        <form onSubmit={addSkill} className="flex flex-wrap gap-2 text-xs">
          <input
            value={newSkill.name}
            onChange={(e) => setNewSkill({ ...newSkill, name: e.target.value })}
            placeholder="New keyword (e.g., Fancy Color Diamonds)..."
            className="flex-1 min-w-[200px] px-3 py-2 rounded border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800"
          />
          <select
            value={newSkill.category}
            onChange={(e) => setNewSkill({ ...newSkill, category: e.target.value })}
            className="px-3 py-2 rounded border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800"
          >
            <option value="DIAMOND">Diamond</option>
            <option value="JEWELLERY">Jewellery</option>
            <option value="BOTH">Both</option>
          </select>
          <input
            type="number"
            step="0.1"
            value={newSkill.weight}
            onChange={(e) => setNewSkill({ ...newSkill, weight: Number(e.target.value) })}
            className="w-24 px-3 py-2 rounded border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800"
          />
          <button className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-gold-500 text-navy-950 font-semibold">
            <Plus className="w-3.5 h-3.5" /> Add Keyword
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 max-h-80 overflow-y-auto text-xs">
          {skills.map((s) => (
            <div key={s.id} className="p-2.5 rounded-lg border border-slate-200 dark:border-navy-700 flex items-center justify-between">
              <div>
                <span className="font-semibold">{s.name}</span>
                <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-navy-800">{s.category}</span>
              </div>
              <button onClick={() => deleteSkill(s.id)} className="text-slate-400 hover:text-red-500">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Audit Logs */}
      {auditLogs.length > 0 && (
        <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 p-5 space-y-3">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Shield className="w-4 h-4 text-gold-500" /> Security & Compliance Audit Log
          </h2>
          <div className="max-h-60 overflow-y-auto text-xs divide-y divide-slate-100 dark:divide-navy-800">
            {auditLogs.map((a) => (
              <div key={a.id} className="py-2 flex items-center justify-between">
                <span>
                  <strong>{a.action}</strong> · {a.target_type} #{a.target_id} ({a.actor_name || "System"})
                </span>
                <span className="text-slate-400">{new Date(a.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
