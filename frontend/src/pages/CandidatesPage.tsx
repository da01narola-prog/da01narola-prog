import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FileSpreadsheet, Search } from "lucide-react";
import { apiDownload, apiFetch } from "../api/client";
import { CandidateDetailDrawer } from "../components/CandidateDetailDrawer";
import { CandidateTable } from "../components/CandidateTable";
import { CandidateListItem, HODItem } from "../types";

interface CandidatesPageProps {
  presetMode?: "ALL" | "DIAMOND" | "JEWELLERY" | "BOTH" | "SHORTLISTED";
  title?: string;
}

export const CandidatesPage: React.FC<CandidatesPageProps> = ({ presetMode = "ALL", title = "Candidate Database" }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [candidates, setCandidates] = useState<CandidateListItem[]>([]);
  const [hods, setHods] = useState<HODItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [drawerCandidateId, setDrawerCandidateId] = useState<number | null>(null);

  // Filters
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [minDiamondExp, setMinDiamondExp] = useState("");
  const [minJewelleryExp, setMinJewelleryExp] = useState("");
  const [skillFilter, setSkillFilter] = useState("");
  const [certFilter, setCertFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [companyFilter, setCompanyFilter] = useState("");
  const [minScore, setMinScore] = useState("");
  const [ordering, setOrdering] = useState("-ai_screening_score");
  const [bulkStatus, setBulkStatus] = useState("SHORTLISTED");

  const buildQueryString = () => {
    const p = new URLSearchParams();
    p.set("page", String(page));
    p.set("ordering", ordering);
    if (search) p.set("search", search);
    if (presetMode === "DIAMOND") p.set("classification", "A_DIAMOND");
    if (presetMode === "JEWELLERY") p.set("classification", "B_JEWELLERY");
    if (presetMode === "BOTH") p.set("classification", "C_BOTH");
    if (presetMode === "SHORTLISTED") p.set("hr_status", "SHORTLISTED");
    if (minDiamondExp) p.set("min_diamond_exp", minDiamondExp);
    if (minJewelleryExp) p.set("min_jewellery_exp", minJewelleryExp);
    if (skillFilter) p.set("skill", skillFilter);
    if (certFilter) p.set("certification", certFilter);
    if (locationFilter) p.set("location", locationFilter);
    if (companyFilter) p.set("company", companyFilter);
    if (minScore) p.set("min_score", minScore);
    const hodParam = searchParams.get("hod");
    if (hodParam) p.set("hod", hodParam);
    return p.toString();
  };

  const loadCandidates = async () => {
    const [res, hodRes] = await Promise.all([
      apiFetch<{ count: number; results: CandidateListItem[] }>(`/candidates/list/?${buildQueryString()}`),
      apiFetch<any>("/candidates/hods/?page_size=200").catch(() => ({ results: [] })),
    ]);
    setCandidates(res.results);
    setTotalCount(res.count);
    setHods((hodRes.results || hodRes || []).filter((h: HODItem) => h.is_active));
  };

  const handleAssignHrField = async (
    candId: number,
    payload: { manual_designation?: string; assigned_hod?: number | null }
  ) => {
    await apiFetch(`/candidates/list/${candId}/assign_hr_fields/`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    loadCandidates();
  };

  const handleUpdateDetails = async (candId: number, payload: Record<string, any>) => {
    await apiFetch(`/candidates/list/${candId}/update_details/`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    loadCandidates();
  };

  useEffect(() => {
    loadCandidates();
  }, [presetMode, page, ordering, search, minDiamondExp, minJewelleryExp, skillFilter, certFilter, locationFilter, companyFilter, minScore]);

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkUpdate = async () => {
    if (!selectedIds.length) return;
    await apiFetch("/candidates/list/bulk_action/", {
      method: "POST",
      body: JSON.stringify({ candidate_ids: selectedIds, action: "set_status", hr_status: bulkStatus }),
    });
    setSelectedIds([]);
    loadCandidates();
  };

  const applyQuickPreset = (preset: string) => {
    setMinDiamondExp("");
    setMinJewelleryExp("");
    setSkillFilter("");
    setCertFilter("");
    if (preset === "dia_gt_2") setMinDiamondExp("2");
    if (preset === "jew_gt_3") setMinJewelleryExp("3");
    if (preset === "gia") setCertFilter("GIA");
    if (preset === "igi") setCertFilter("IGI");
    if (preset === "grading") setSkillFilter("Diamond grading");
    if (preset === "manufacturing") setSkillFilter("Diamond manufacturing");
    if (preset === "jew_sales") setSkillFilter("Jewellery sales");
    if (preset === "jew_merch") setSkillFilter("Jewellery merchandising");
    if (preset === "cad") setSkillFilter("CAD/CAM");
    if (preset === "lgd") setSkillFilter("Lab-grown diamonds");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">{title}</h1>
          <p className="text-xs text-slate-500">{totalCount} candidates matching current criteria</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() =>
              apiDownload(`/api/candidates/list/export-excel/?${buildQueryString()}`, "diamond_talent_candidates.xlsx")
            }
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel
          </button>
        </div>
      </div>

      {/* Quick Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "clear", label: "Reset Filters" },
          { id: "dia_gt_2", label: "Diamond Exp > 2 yrs" },
          { id: "jew_gt_3", label: "Jewellery Exp > 3 yrs" },
          { id: "gia", label: "GIA Certified" },
          { id: "igi", label: "IGI Certified" },
          { id: "grading", label: "Diamond Grading" },
          { id: "manufacturing", label: "Diamond Manufacturing" },
          { id: "jew_sales", label: "Jewellery Sales" },
          { id: "jew_merch", label: "Jewellery Merchandising" },
          { id: "cad", label: "Jewellery CAD" },
          { id: "lgd", label: "Lab-Grown Diamonds" },
        ].map((q) => (
          <button
            key={q.id}
            onClick={() => applyQuickPreset(q.id)}
            className="px-3 py-1.5 rounded-full text-xs font-medium border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 hover:border-gold-500 transition"
          >
            {q.label}
          </button>
        ))}
      </div>

      {/* Multi-field Filter Bar */}
      <div className="bg-white dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700 p-4 grid grid-cols-2 md:grid-cols-6 gap-3 text-xs">
        <div className="relative col-span-2">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Global search (name, skill, company, phone)..."
            className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800"
          />
        </div>
        <input
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          placeholder="Location (Mumbai, Surat...)"
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800"
        />
        <input
          value={companyFilter}
          onChange={(e) => setCompanyFilter(e.target.value)}
          placeholder="Current Company"
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800"
        />
        <input
          value={minScore}
          onChange={(e) => setMinScore(e.target.value)}
          placeholder="Min AI Score (e.g. 70)"
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800"
        />
        <select
          value={ordering}
          onChange={(e) => setOrdering(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800"
        >
          <option value="-ai_screening_score">Sort: Highest AI Score</option>
          <option value="-diamond_experience_years">Sort: Diamond Exp</option>
          <option value="-jewellery_experience_years">Sort: Jewellery Exp</option>
          <option value="-total_experience_years">Sort: Total Exp</option>
          <option value="-created_at">Sort: Newest Received</option>
        </select>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="flex items-center gap-3 bg-white dark:bg-navy-900 p-3 rounded-xl border border-slate-200 dark:border-navy-700 text-xs">
          <span className="font-semibold">{selectedIds.length} selected:</span>
          <select
            value={bulkStatus}
            onChange={(e) => setBulkStatus(e.target.value)}
            className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800"
          >
            <option value="SHORTLISTED">Mark Shortlisted</option>
            <option value="UNDER_REVIEW">Mark Under Review</option>
            <option value="REJECTED">Mark Rejected</option>
            <option value="ARCHIVED">Archive</option>
          </select>
          <button onClick={handleBulkUpdate} className="px-3 py-1.5 rounded bg-navy-900 text-white font-semibold">
            Apply Bulk Status
          </button>
        </div>
      )}

      <CandidateTable
        candidates={candidates}
        hods={hods}
        selectedIds={selectedIds}
        onToggleSelect={toggleSelect}
        onCompareSelected={() => navigate(`/compare?ids=${selectedIds.join(",")}`)}
        onAssignHrField={handleAssignHrField}
        onUpdateDetails={handleUpdateDetails}
        onOpenDetail={(cid) => setDrawerCandidateId(cid)}
      />

      {drawerCandidateId !== null && (
        <CandidateDetailDrawer
          candidateId={drawerCandidateId}
          hods={hods}
          onClose={() => setDrawerCandidateId(null)}
          onUpdated={loadCandidates}
        />
      )}

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>Page {page}</span>
        <div className="flex gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-3 py-1.5 rounded border border-slate-200 dark:border-navy-700 disabled:opacity-40"
          >
            Previous
          </button>
          <button
            disabled={candidates.length < 20}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1.5 rounded border border-slate-200 dark:border-navy-700 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
};
