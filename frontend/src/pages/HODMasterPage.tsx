import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, X } from "lucide-react";
import { apiFetch } from "../api/client";
import { HODItem } from "../types";

export const HODMasterPage: React.FC = () => {
  const navigate = useNavigate();
  const [hods, setHods] = useState<HODItem[]>([]);
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [activeOnly, setActiveOnly] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<HODItem | null>(null);
  const [form, setForm] = useState({
    name: "",
    designation: "",
    department: "",
    reporting_manager: "",
    email: "",
    phone: "",
    is_active: true,
  });

  const loadHods = async () => {
    const res = await apiFetch<any>("/candidates/hods/?page_size=200");
    setHods(res.results || res || []);
  };

  useEffect(() => {
    loadHods();
  }, []);

  const departments = Array.from(new Set(hods.map((h) => h.department).filter(Boolean))).sort();
  const filtered = hods.filter((h) => {
    const q = search.toLowerCase();
    const mSearch =
      !q ||
      h.name.toLowerCase().includes(q) ||
      (h.designation || "").toLowerCase().includes(q) ||
      (h.reporting_manager || "").toLowerCase().includes(q);
    const mDept = !department || h.department === department;
    const mActive = !activeOnly || h.is_active;
    return mSearch && mDept && mActive;
  });

  const openModal = (item: HODItem | null) => {
    setEditing(item);
    setForm(
      item
        ? {
            name: item.name,
            designation: item.designation || "",
            department: item.department,
            reporting_manager: item.reporting_manager || "",
            email: item.email || "",
            phone: item.phone || "",
            is_active: item.is_active,
          }
        : { name: "", designation: "", department: "", reporting_manager: "", email: "", phone: "", is_active: true }
    );
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) {
      await apiFetch(`/candidates/hods/${editing.id}/`, { method: "PATCH", body: JSON.stringify(form) });
    } else {
      await apiFetch("/candidates/hods/", { method: "POST", body: JSON.stringify(form) });
    }
    setModalOpen(false);
    loadHods();
  };

  const handleDelete = async () => {
    if (!editing || !confirm("Delete this HOD?")) return;
    await apiFetch(`/candidates/hods/${editing.id}/`, { method: "DELETE" });
    setModalOpen(false);
    loadHods();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">HOD master</h1>
          <span className="text-lg font-semibold text-slate-400">{hods.length}</span>
        </div>
        <button
          onClick={() => openModal(null)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-900 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4 text-gold-400" /> Add HOD
        </button>
      </div>

      <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 p-3 flex flex-wrap items-center gap-3 text-xs">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by HOD name..."
          className="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800"
        />
        <select
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800"
        >
          <option value="">All departments</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input type="checkbox" checked={activeOnly} onChange={(e) => setActiveOnly(e.target.checked)} />
          Active only
        </label>
      </div>

      <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 overflow-hidden shadow-sm">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="bg-slate-50 dark:bg-navy-800 border-b border-slate-200 dark:border-navy-700 text-slate-500">
              <th className="p-3.5">HOD</th>
              <th className="p-3.5">Department</th>
              <th className="p-3.5">Contact</th>
              <th className="p-3.5">Open</th>
              <th className="p-3.5">In progress</th>
              <th className="p-3.5">Hired</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
            {filtered.map((h) => (
              <tr key={h.id} className="hover:bg-slate-50 dark:hover:bg-navy-800/50">
                <td className="p-3.5">
                  <div className="font-bold text-navy-900 dark:text-white">{h.name}</div>
                  <div className="text-[11px] text-slate-500">
                    {h.designation || "—"}
                    {h.reporting_manager ? ` · Mgr: ${h.reporting_manager}` : ""}
                  </div>
                </td>
                <td className="p-3.5">{h.department}</td>
                <td className="p-3.5">
                  <div>{h.email || "—"}</div>
                  <div className="text-[11px] text-slate-500">{h.phone}</div>
                </td>
                <td className="p-3.5 font-semibold">{h.open_count}</td>
                <td className="p-3.5 font-semibold">{h.in_progress_count}</td>
                <td className="p-3.5 font-semibold">{h.hired_count}</td>
                <td className="p-3.5">{h.is_active ? "Active" : "Inactive"}</td>
                <td className="p-3.5 text-right space-x-2">
                  <button
                    onClick={() => navigate(`/candidates?hod=${h.id}`)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-navy-700 font-semibold hover:bg-slate-100"
                  >
                    Candidates ({h.total_candidates})
                  </button>
                  <button
                    onClick={() => openModal(h)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-navy-700 font-semibold hover:bg-slate-100"
                  >
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-navy-950/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">{editing ? `Edit HOD — ${editing.name}` : "Add HOD"}</h2>
              <button onClick={() => setModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="HOD Name *"
                required
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800"
              />
              <input
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                placeholder="Title / Designation (e.g. Head - Production)"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800"
              />
              <input
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                placeholder="Department *"
                required
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800"
              />
              <input
                value={form.reporting_manager}
                onChange={(e) => setForm({ ...form, reporting_manager: e.target.value })}
                placeholder="Reporting Manager (Takes Interview)"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="Email"
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800"
                />
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="Phone"
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800"
                />
              </div>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                />
                Active
              </label>
              <div className="flex justify-between pt-2">
                {editing && (
                  <button type="button" onClick={handleDelete} className="px-3 py-2 rounded-lg bg-red-50 text-red-600 font-semibold">
                    Delete
                  </button>
                )}
                <div className="flex gap-2 ml-auto">
                  <button type="button" onClick={() => setModalOpen(false)} className="px-3 py-2 rounded-lg border">
                    Cancel
                  </button>
                  <button type="submit" className="px-4 py-2 rounded-lg bg-navy-900 text-white font-semibold">
                    Save HOD
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
