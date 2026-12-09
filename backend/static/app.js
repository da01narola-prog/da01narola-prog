/* Diamond Talent Intelligence — Zero-Dependency Enterprise Web Dashboard */
const state = {
  token: localStorage.getItem("dti_access_token") || "",
  user: null,
  route: "dashboard",
  routeArg: null,
  dark: localStorage.getItem("dti_theme") === "dark",
  selectedIds: [],
  filters: { search: "", classification: "", source_type: "", min_score: "", min_diamond_exp: "", min_jewellery_exp: "", skill: "", certification: "", location: "", company: "", hod: "", ordering: "-ai_screening_score" },
  hodFilters: { search: "", department: "", activeOnly: false },
  notifications: [],
  showNotifs: false,
  statusBanner: "",
};

if (state.dark) document.documentElement.classList.add("dark");

const CLS_LABELS = {
  A_DIAMOND: "A · Diamond Industry",
  B_JEWELLERY: "B · Jewellery Industry",
  C_BOTH: "C · Both Industries",
  D_KNOWLEDGE: "D · Diamond Knowledge",
  E_POTENTIAL: "E · Potential (Verify)",
  F_NON_RELEVANT: "F · Non-Relevant",
};

function esc(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

async function api(path, opts = {}) {
  const headers = new Headers(opts.headers || {});
  if (state.token) headers.set("Authorization", `Bearer ${state.token}`);
  if (!(opts.body instanceof FormData) && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const res = await fetch(`/api${path}`, { ...opts, headers });
  if (res.status === 401) {
    state.token = "";
    state.user = null;
    localStorage.removeItem("dti_access_token");
    render();
    throw new Error("Unauthorized");
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Error ${res.status}`);
  }
  return res.json();
}

async function downloadProtected(url, filename) {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${state.token}` } });
  const blob = await res.blob();
  const u = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = u;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(u);
}

function navTo(route, arg = null) {
  state.route = route;
  state.routeArg = arg;
  state.statusBanner = "";
  render();
}

/* ---------- SVG Charts (Zero-Dependency) ---------- */
function renderBarSvg(items, labelKey, valKey, color = "#c9a227") {
  if (!items || !items.length) return `<p class="muted">No data</p>`;
  const maxVal = Math.max(1, ...items.map((i) => i[valKey] || 0));
  return items
    .map((item) => {
      const pct = Math.round(((item[valKey] || 0) / maxVal) * 100);
      return `<div style="margin-bottom:8px;">
        <div class="flex-between" style="font-size:11.5px;margin-bottom:3px;">
          <span>${esc(item[labelKey])}</span><strong>${item[valKey]}</strong>
        </div>
        <div style="height:8px;background:var(--surface-alt);border-radius:4px;overflow:hidden;">
          <div style="height:100%;width:${pct}%;background:${color};border-radius:4px;"></div>
        </div>
      </div>`;
    })
    .join("");
}

function renderGroupedBarSvg(items) {
  return items
    .map((i) => {
      const max = Math.max(1, i.diamond, i.jewellery);
      return `<div style="margin-bottom:10px;">
        <div class="flex-between" style="font-size:11.5px;margin-bottom:3px;">
          <span>${esc(i.segment)}</span>
          <span>Diamond: <strong>${i.diamond}</strong> | Jewellery: <strong>${i.jewellery}</strong></span>
        </div>
        <div style="display:flex;gap:4px;height:8px;">
          <div style="width:${(i.diamond / Math.max(1, max)) * 50}%;background:#0284c7;border-radius:3px;"></div>
          <div style="width:${(i.jewellery / Math.max(1, max)) * 50}%;background:#c9a227;border-radius:3px;"></div>
        </div>
      </div>`;
    })
    .join("");
}

/* ---------- Auth Screen ---------- */
function renderLogin() {
  document.getElementById("app").innerHTML = `
    <div class="login-wrap">
      <div class="login-card">
        <div class="brand">
          <div class="brand-icon">◆</div>
          <div>
            <div style="font-weight:800;font-size:16px;">DIAMOND TALENT INTELLIGENCE</div>
            <div style="font-size:11px;color:var(--gold);font-weight:600;">AI Recruitment & WhatsApp Screening</div>
          </div>
        </div>
        <form id="login-form">
          <label class="kpi-label">Username</label>
          <input id="l-user" class="input mt-2 mb-3" value="admin" required />
          <label class="kpi-label">Password</label>
          <input id="l-pass" type="password" class="input mt-2 mb-4" value="Admin@12345" required />
          <div id="l-err" style="color:var(--danger);font-size:12px;margin-bottom:10px;"></div>
          <button type="submit" class="btn btn-primary" style="width:100%;justify-content:center;padding:10px;">Sign In to Workspace</button>
        </form>
        <div class="card mt-4" style="background:var(--surface-alt);font-size:11.5px;">
          <strong>Demo RBAC Credentials:</strong><br/>
          Admin: <code>admin</code> / <code>Admin@12345</code><br/>
          Recruiter: <code>recruiter</code> / <code>Recruiter@12345</code><br/>
          Viewer: <code>viewer</code> / <code>Viewer@12345</code>
        </div>
      </div>
    </div>`;
  document.getElementById("login-form").onsubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/auth/login/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: document.getElementById("l-user").value,
          password: document.getElementById("l-pass").value,
        }),
      });
      if (!res.ok) throw new Error("Invalid credentials");
      const data = await res.json();
      state.token = data.access;
      state.user = data.user;
      localStorage.setItem("dti_access_token", data.access);
      render();
    } catch (err) {
      document.getElementById("l-err").textContent = err.message;
    }
  };
}

/* ---------- Shell & Navigation ---------- */
const NAV = [
  ["dashboard", "Dashboard"],
  ["inbox", "Resume Inbox"],
  ["candidates_all", "All Candidates"],
  ["candidates_diamond", "Diamond Candidates"],
  ["candidates_jewellery", "Jewellery Candidates"],
  ["candidates_both", "Both Industries"],
  ["candidates_shortlisted", "Shortlisted"],
  ["job_matching", "Job Matching"],
  ["pipeline", "Interview Pipeline"],
  ["hod_master", "HOD Master"],
  ["analytics", "Analytics"],
  ["settings", "Settings"],
];

function renderShell(innerHtml) {
  const notifs = Array.isArray(state.notifications) ? state.notifications : [];
  const unread = notifs.filter((n) => !n.is_read).length;
  document.getElementById("app").innerHTML = `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="sidebar-header">
          <div style="display:flex;align-items:center;gap:10px;">
            <div class="brand-icon" style="width:34px;height:34px;font-size:15px;">◆</div>
            <div>
              <div style="font-weight:800;font-size:13px;color:#fff;">DIAMOND TALENT</div>
              <div style="font-size:10px;letter-spacing:0.12em;color:var(--gold-light);">INTELLIGENCE ATS</div>
            </div>
          </div>
        </div>
        <div class="sidebar-nav">
          ${NAV.map(([r, label]) => `<button class="nav-btn ${state.route === r ? "active" : ""}" data-route="${r}">${label}</button>`).join("")}
        </div>
        <div class="sidebar-footer">
          <div>
            <div style="font-size:12px;font-weight:700;color:#fff;">${esc(state.user?.username)}</div>
            <div style="font-size:10px;color:var(--gold-light);">${esc(state.user?.role)}</div>
          </div>
          <button id="logout-btn" class="btn" style="padding:5px 10px;font-size:11px;">Logout</button>
        </div>
      </aside>
      <div class="main-col">
        <header class="topbar">
          <form id="global-search-form" style="flex:1;max-width:420px;display:flex;gap:6px;">
            <input id="global-search-input" class="input" value="${esc(state.filters.search)}" placeholder="Global search: candidate, GIA/IGI, company, skill..." />
            <button class="btn btn-primary" type="submit">Search</button>
          </form>
          <div style="display:flex;align-items:center;gap:8px;position:relative;">
            <button id="theme-btn" class="btn">${state.dark ? "☀ Light" : "🌙 Dark"}</button>
            <button id="notif-btn" class="btn">🔔 Alerts ${unread ? `(${unread})` : ""}</button>
          </div>
        </header>
        ${
          state.showNotifs
            ? `<div class="popover">
                <div class="flex-between mb-3"><strong>Notifications</strong><button id="mark-read-btn" class="pill">Mark Read</button></div>
                ${notifs.map((n) => `<div class="card mb-3" style="padding:10px;cursor:pointer;" onclick="navTo('profile', ${n.candidate || 0})"><strong>${esc(n.title)}</strong><div class="muted">${esc(n.message)}</div></div>`).join("") || '<p class="muted">No notifications</p>'}
              </div>`
            : ""
        }
        <main class="content">
          ${state.statusBanner ? `<div class="card mb-4" style="border-color:var(--gold);background:rgba(201,162,39,0.08);">${esc(state.statusBanner)}</div>` : ""}
          ${innerHtml}
        </main>
      </div>
    </div>`;

  document.querySelectorAll(".nav-btn").forEach((b) => (b.onclick = () => navTo(b.dataset.route)));
  document.getElementById("logout-btn").onclick = () => {
    state.token = "";
    state.user = null;
    localStorage.removeItem("dti_access_token");
    render();
  };
  document.getElementById("theme-btn").onclick = () => {
    state.dark = !state.dark;
    document.documentElement.classList.toggle("dark", state.dark);
    localStorage.setItem("dti_theme", state.dark ? "dark" : "light");
    render();
  };
  document.getElementById("notif-btn").onclick = () => {
    state.showNotifs = !state.showNotifs;
    render();
  };
  if (document.getElementById("mark-read-btn")) {
    document.getElementById("mark-read-btn").onclick = async () => {
      await api("/candidates/notifications/mark-read/", { method: "POST", body: "{}" });
      state.notifications.forEach((n) => (n.is_read = true));
      render();
    };
  }
  document.getElementById("global-search-form").onsubmit = (e) => {
    e.preventDefault();
    state.filters.search = document.getElementById("global-search-input").value;
    navTo("candidates_all");
  };
}

/* ---------- Views ---------- */
async function loadDashboardView() {
  const p = new URLSearchParams();
  if (state.filters.classification) p.set("classification", state.filters.classification);
  if (state.filters.source_type) p.set("source_type", state.filters.source_type);
  if (state.filters.min_score) p.set("min_score", state.filters.min_score);
  const data = await api(`/candidates/dashboard/?${p.toString()}`);
  const k = data.kpis;
  const c = data.charts;

  renderShell(`
    <div class="flex-between mb-4">
      <div>
        <h1 style="font-size:22px;font-weight:800;">Recruitment Intelligence Dashboard</h1>
        <p class="muted">Real-time AI screening & WhatsApp intake analytics</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <select id="df-cls" class="select" style="width:auto;">
          <option value="">All Classifications</option>
          ${Object.entries(CLS_LABELS).map(([k, v]) => `<option value="${k}" ${state.filters.classification === k ? "selected" : ""}>${v}</option>`).join("")}
        </select>
        <select id="df-src" class="select" style="width:auto;">
          <option value="">All Sources</option>
          <option value="WHATSAPP" ${state.filters.source_type === "WHATSAPP" ? "selected" : ""}>WhatsApp Business</option>
          <option value="MANUAL_UPLOAD" ${state.filters.source_type === "MANUAL_UPLOAD" ? "selected" : ""}>Manual Upload</option>
        </select>
        <button class="btn btn-primary" onclick="navTo('inbox')">+ Upload / Simulate WhatsApp</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card navy" onclick="navTo('candidates_all')"><div class="kpi-label">Resumes Received</div><div class="kpi-val">${k.total_resumes_received}</div></div>
      <div class="kpi-card navy"><div class="kpi-label">Analyzed</div><div class="kpi-val">${k.total_candidates_analyzed}</div></div>
      <div class="kpi-card sky" onclick="navTo('candidates_diamond')"><div class="kpi-label">Diamond Industry</div><div class="kpi-val">${k.diamond_industry_candidates}</div></div>
      <div class="kpi-card" onclick="navTo('candidates_jewellery')"><div class="kpi-label">Jewellery Industry</div><div class="kpi-val">${k.jewellery_industry_candidates}</div></div>
      <div class="kpi-card emerald" onclick="navTo('candidates_both')"><div class="kpi-label">Both Industries</div><div class="kpi-val">${k.both_industries_candidates}</div></div>
      <div class="kpi-card sky"><div class="kpi-label">Diamond Knowledge</div><div class="kpi-val">${k.diamond_knowledge_candidates}</div></div>
      <div class="kpi-card"><div class="kpi-label">Potential (Verify)</div><div class="kpi-val">${k.potential_candidates}</div></div>
      <div class="kpi-card slate"><div class="kpi-label">Non-Relevant</div><div class="kpi-val">${k.non_relevant_candidates}</div></div>
      <div class="kpi-card emerald" onclick="navTo('candidates_shortlisted')"><div class="kpi-label">Shortlisted</div><div class="kpi-val">${k.shortlisted_candidates}</div></div>
      <div class="kpi-card slate"><div class="kpi-label">Pending Processing</div><div class="kpi-val">${k.pending_processing}</div></div>
    </div>

    <div class="charts-grid">
      <div class="card"><h3 class="mb-3">Industry Classification Distribution</h3>${renderBarSvg(c.industry_distribution, "name", "value", "#0284c7")}</div>
      <div class="card"><h3 class="mb-3">Diamond vs Jewellery Experience</h3>${renderGroupedBarSvg(c.diamond_vs_jewellery)}</div>
      <div class="card"><h3 class="mb-3">Experience Ranges</h3>${renderBarSvg(c.experience_ranges, "range", "count", "#0f172a")}</div>
      <div class="card"><h3 class="mb-3">Top Detected Skills</h3>${renderBarSvg(c.skill_distribution.slice(0, 8), "skill_name", "count", "#c9a227")}</div>
      <div class="card"><h3 class="mb-3">Employer Distribution</h3>${renderBarSvg(c.employer_distribution.slice(0, 7), "current_company", "count", "#334155")}</div>
      <div class="card"><h3 class="mb-3">Recruitment Pipeline</h3>${renderBarSvg(c.recruitment_pipeline, "stage", "count", "#059669")}</div>
      <div class="card" style="grid-column:1/-1;"><h3 class="mb-3">Monthly Candidate Intake</h3>${renderBarSvg(c.monthly_intake, "month", "count", "#c9a227")}</div>
    </div>`);

  document.getElementById("df-cls").onchange = (e) => { state.filters.classification = e.target.value; loadDashboardView(); };
  document.getElementById("df-src").onchange = (e) => { state.filters.source_type = e.target.value; loadDashboardView(); };
}

async function loadCandidatesView(preset) {
  const p = new URLSearchParams();
  p.set("ordering", state.filters.ordering);
  if (state.filters.search) p.set("search", state.filters.search);
  if (preset === "diamond") p.set("classification", "A_DIAMOND");
  if (preset === "jewellery") p.set("classification", "B_JEWELLERY");
  if (preset === "both") p.set("classification", "C_BOTH");
  if (preset === "shortlisted") p.set("hr_status", "SHORTLISTED");
  if (state.filters.min_diamond_exp) p.set("min_diamond_exp", state.filters.min_diamond_exp);
  if (state.filters.min_jewellery_exp) p.set("min_jewellery_exp", state.filters.min_jewellery_exp);
  if (state.filters.skill) p.set("skill", state.filters.skill);
  if (state.filters.certification) p.set("certification", state.filters.certification);
  if (state.filters.location) p.set("location", state.filters.location);
  if (state.filters.company) p.set("company", state.filters.company);
  if (state.filters.min_score) p.set("min_score", state.filters.min_score);
  if (state.filters.hod) p.set("hod", state.filters.hod);

  const [res, hodRes] = await Promise.all([
    api(`/candidates/list/?${p.toString()}`),
    api("/candidates/hods/?page_size=200").catch(() => ({ results: [] })),
  ]);
  const rows = res.results || [];
  const hods = (hodRes.results || hodRes || []).filter((h) => h.is_active);
  const titles = { all: "All Candidates", diamond: "Diamond Industry Candidates", jewellery: "Jewellery Industry Candidates", both: "Both Industries", shortlisted: "Shortlisted Candidates" };
  const activeHodFilter = state.filters.hod ? (hodRes.results || hodRes || []).find((h) => String(h.id) === String(state.filters.hod)) : null;

  renderShell(`
    <div class="flex-between mb-4">
      <div>
        <h1 style="font-size:22px;font-weight:800;">${titles[preset]} (${res.count})</h1>
        <p class="muted">${activeHodFilter ? `Filtered by HOD: ${esc(activeHodFilter.name)} (${esc(activeHodFilter.department)})` : "Filter, write manual designation, assign HOD interviewer, or export to Excel"}</p>
      </div>
      <div style="display:flex;gap:8px;">
        ${state.selectedIds.length >= 2 ? `<button class="btn btn-gold" onclick="navTo('compare', '${state.selectedIds.join(",")}')">Compare Selected (${state.selectedIds.length})</button>` : ""}
        <button id="export-xlsx-btn" class="btn btn-emerald">Export Excel (.xlsx)</button>
      </div>
    </div>

    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;">
      <button class="pill" onclick="applyPreset('clear')">Reset</button>
      <button class="pill" onclick="applyPreset('dia2')">Diamond Exp > 2y</button>
      <button class="pill" onclick="applyPreset('jew3')">Jewellery Exp > 3y</button>
      <button class="pill" onclick="applyPreset('gia')">GIA Certified</button>
      <button class="pill" onclick="applyPreset('igi')">IGI Certified</button>
      <button class="pill" onclick="applyPreset('grading')">Diamond Grading</button>
      <button class="pill" onclick="applyPreset('mfg')">Diamond Manufacturing</button>
      <button class="pill" onclick="applyPreset('sales')">Jewellery Sales</button>
      <button class="pill" onclick="applyPreset('merch')">Jewellery Merchandising</button>
      <button class="pill" onclick="applyPreset('cad')">CAD/CAM</button>
      <button class="pill" onclick="applyPreset('lgd')">Lab-Grown Diamonds</button>
    </div>

    <div class="card mb-4" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;">
      <input id="f-loc" class="input" value="${esc(state.filters.location)}" placeholder="Location..." />
      <input id="f-comp" class="input" value="${esc(state.filters.company)}" placeholder="Company..." />
      <input id="f-score" class="input" value="${esc(state.filters.min_score)}" placeholder="Min Score (e.g. 70)" />
      <select id="f-ord" class="select">
        <option value="-ai_screening_score" ${state.filters.ordering === "-ai_screening_score" ? "selected" : ""}>Highest AI Score</option>
        <option value="-diamond_experience_years" ${state.filters.ordering === "-diamond_experience_years" ? "selected" : ""}>Diamond Exp</option>
        <option value="-jewellery_experience_years" ${state.filters.ordering === "-jewellery_experience_years" ? "selected" : ""}>Jewellery Exp</option>
        <option value="-created_at" ${state.filters.ordering === "-created_at" ? "selected" : ""}>Newest Received</option>
      </select>
      <button id="f-apply" class="btn btn-primary">Apply Filters</button>
    </div>

    <div class="card table-wrap" style="padding:0;">
      <table>
        <thead>
          <tr>
            <th></th><th>ID</th><th>Candidate</th><th>Contact</th><th>Role & Company</th>
            <th>Manual Designation</th><th>HOD / Interviewer (Dept & Mgr)</th>
            <th>Exp (Tot/Dia/Jew)</th><th>Skills</th><th>Classification</th>
            <th>AI Score</th><th>Source</th><th>Status</th><th>Resume</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((c) => `
            <tr>
              <td><input type="checkbox" ${state.selectedIds.includes(c.id) ? "checked" : ""} onchange="toggleSelect(${c.id})" /></td>
              <td style="font-family:monospace;font-size:11px;">${esc(c.candidate_code)}</td>
              <td><a href="javascript:void(0)" onclick="navTo('profile', ${c.id})" style="font-weight:700;color:var(--text);">${esc(c.full_name)}</a><div class="muted">${esc(c.location)}</div></td>
              <td>${esc(c.phone)}<div class="muted">${esc(c.email)}</div></td>
              <td><strong>${esc(c.current_designation)}</strong><div class="muted">${esc(c.current_company)}</div></td>
              <td>
                <input class="input" style="min-width:145px;padding:6px 8px;font-size:12px;" value="${esc(c.manual_designation || "")}" placeholder="Write designation..." onchange="saveCandidateHrField(${c.id}, {manual_designation: this.value})" />
              </td>
              <td>
                <select class="select" style="min-width:190px;padding:6px 8px;font-size:12px;" onchange="saveCandidateHrField(${c.id}, {assigned_hod: this.value ? Number(this.value) : null})">
                  <option value="">-- Select HOD --</option>
                  ${hods.map((h) => `<option value="${h.id}" ${c.assigned_hod === h.id ? "selected" : ""}>${esc(h.name)} — ${esc(h.department)}${h.reporting_manager ? ` (Mgr: ${esc(h.reporting_manager)})` : ""}</option>`).join("")}
                </select>
                ${c.assigned_hod_name ? `<div class="muted" style="margin-top:3px;">${esc(c.assigned_hod_department)}${c.assigned_hod_reporting_manager ? ` · Mgr: ${esc(c.assigned_hod_reporting_manager)}` : ""}</div>` : ""}
              </td>
              <td>${c.total_experience_years}y / <span style="color:var(--sky)">${c.diamond_experience_years}y</span> / <span style="color:var(--gold)">${c.jewellery_experience_years}y</span></td>
              <td>${(c.skills_list || []).slice(0, 4).map((s) => `<span class="badge">${esc(s)}</span>`).join(" ")}</td>
              <td><span class="badge badge-${c.effective_classification}">${CLS_LABELS[c.effective_classification] || c.effective_classification}</span></td>
              <td><strong>${c.ai_screening_score.toFixed(1)}</strong>/100 <div class="muted">${Math.round(c.screening_confidence)}% conf</div></td>
              <td>${esc(c.source_name)}</td>
              <td><span class="badge">${esc(c.hr_status)}</span></td>
              <td>
                ${c.primary_resume_id ? `<button class="btn" onclick="downloadProtected('/api/candidates/list/${c.id}/resumes/${c.primary_resume_id}/download/', '${esc(c.primary_resume_filename)}')">⬇ PDF</button>` : "—"}
              </td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>`);

  document.getElementById("export-xlsx-btn").onclick = () => downloadProtected(`/api/candidates/list/export-excel/?${p.toString()}`, "diamond_talent_candidates.xlsx");
  document.getElementById("f-apply").onclick = () => {
    state.filters.location = document.getElementById("f-loc").value;
    state.filters.company = document.getElementById("f-comp").value;
    state.filters.min_score = document.getElementById("f-score").value;
    state.filters.ordering = document.getElementById("f-ord").value;
    loadCandidatesView(preset);
  };
}

window.toggleSelect = (id) => {
  state.selectedIds = state.selectedIds.includes(id) ? state.selectedIds.filter((x) => x !== id) : [...state.selectedIds, id];
  render();
};

window.saveCandidateHrField = async (candId, payload) => {
  try {
    await api(`/candidates/list/${candId}/assign_hr_fields/`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    state.statusBanner = "Saved Designation / HOD Interviewer assignment.";
    render();
  } catch (err) {
    state.statusBanner = `Error saving assignment: ${err.message}`;
    render();
  }
};

window.applyPreset = (p) => {
  state.filters.min_diamond_exp = ""; state.filters.min_jewellery_exp = ""; state.filters.skill = ""; state.filters.certification = ""; state.filters.hod = "";
  if (p === "dia2") state.filters.min_diamond_exp = "2";
  if (p === "jew3") state.filters.min_jewellery_exp = "3";
  if (p === "gia") state.filters.certification = "GIA";
  if (p === "igi") state.filters.certification = "IGI";
  if (p === "grading") state.filters.skill = "Diamond grading";
  if (p === "mfg") state.filters.skill = "Diamond manufacturing";
  if (p === "sales") state.filters.skill = "Jewellery sales";
  if (p === "merch") state.filters.skill = "Jewellery merchandising";
  if (p === "cad") state.filters.skill = "CAD/CAM";
  if (p === "lgd") state.filters.skill = "Lab-grown diamonds";
  render();
};

async function loadInboxView() {
  const msgs = await api("/whatsapp/messages/");
  const list = msgs.results || msgs;
  const portalUrl = `${window.location.origin}/apply/`;
  renderShell(`
    <h1 style="font-size:22px;font-weight:800;">Resume Inbox & WhatsApp Business Automation</h1>
    <p class="muted mb-4">Direct resume upload, Free Candidate Portal Link, or Official WhatsApp Business Simulator</p>

    <div class="card mb-4" style="border-left:4px solid var(--gold);">
      <div class="flex-between">
        <div>
          <h3 style="margin-bottom:4px;">Free Candidate Portal Link (Share in WhatsApp Business Auto-Greeting)</h3>
          <p class="muted">Candidates tap this link from your free WhatsApp Business app to upload their CV directly into AI Screening — $0 cost.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <a href="/apply/" target="_blank" class="btn btn-gold">Open /apply/ Portal ↗</a>
          <button id="copy-portal-btn" class="btn btn-primary">Copy Link</button>
          <button id="copy-greeting-btn" class="btn">Copy WhatsApp Greeting</button>
        </div>
      </div>
      <div class="mt-2" style="font-family:monospace;font-size:12px;background:var(--surface-alt);padding:8px 10px;border-radius:8px;">${esc(portalUrl)}</div>
    </div>

    <div class="grid-2 mb-4">
      <form id="manual-up-form" class="card">
        <h3 class="mb-3">Direct Resume Upload (PDF / DOCX / TXT / Image)</h3>
        <input id="m-files" type="file" multiple accept=".pdf,.docx,.doc,.txt,.png,.jpg,.jpeg" class="input mb-3" />
        <button class="btn btn-primary" type="submit">Upload & Run AI Screening</button>
      </form>
      <form id="wa-sim-form" class="card">
        <h3 class="mb-3">WhatsApp Business Webhook Simulator</h3>
        <div class="grid-2" style="gap:8px;margin-bottom:8px;">
          <input id="w-name" class="input" value="Aarav Zaveri" placeholder="Sender Name" />
          <input id="w-phone" class="input" value="+919820123456" placeholder="Phone" />
        </div>
        <input id="w-cap" class="input mb-3" value="Applying for Diamond Grader role" placeholder="Caption" />
        <input id="w-file" type="file" accept=".pdf,.docx,.doc,.txt,.png,.jpg,.jpeg" class="input mb-3" />
        <button class="btn btn-emerald" type="submit">Simulate Incoming WhatsApp Resume</button>
      </form>
    </div>
    <div class="card table-wrap" style="padding:0;">
      <table>
        <thead><tr><th>WA Message ID</th><th>Sender</th><th>Filename</th><th>Status</th><th>Candidate</th><th>Score</th><th>Received</th></tr></thead>
        <tbody>
          ${list.map((m) => `<tr>
            <td style="font-family:monospace;font-size:11px;">${esc(m.wa_message_id)}</td>
            <td><strong>${esc(m.sender_name)}</strong><div class="muted">${esc(m.sender_phone)}</div></td>
            <td>${esc(m.original_filename)}</td>
            <td><span class="badge badge-C_BOTH">${esc(m.processing_status)} ${m.is_mock ? "(Mock)" : ""}</span></td>
            <td>${m.candidate ? `<a href="javascript:void(0)" onclick="navTo('profile', ${m.candidate})" style="font-weight:700;">${esc(m.candidate_name)}</a>` : "—"}</td>
            <td>${m.ai_score ?? "—"}</td>
            <td class="muted">${new Date(m.received_at).toLocaleString()}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>`);

  document.getElementById("copy-portal-btn").onclick = () => {
    navigator.clipboard?.writeText(portalUrl);
    state.statusBanner = `Copied Candidate Portal Link: ${portalUrl}`;
    render();
  };

  document.getElementById("copy-greeting-btn").onclick = () => {
    const txt = `Thank you for contacting our HR team! Please upload your resume here so our recruitment team can review your profile immediately: ${portalUrl}`;
    navigator.clipboard?.writeText(txt);
    state.statusBanner = "Copied WhatsApp Business Auto-Greeting text to clipboard!";
    render();
  };

  document.getElementById("manual-up-form").onsubmit = async (e) => {
    e.preventDefault();
    const files = document.getElementById("m-files").files;
    if (!files.length) return;
    const fd = new FormData();
    Array.from(files).forEach((f) => fd.append("files", f));
    const res = await api("/candidates/list/upload/", { method: "POST", body: fd });
    state.statusBanner = `Screened ${res.created.length} resume(s) successfully.`;
    if (res.created.length === 1) navTo("profile", res.created[0].id);
    else loadInboxView();
  };

  document.getElementById("wa-sim-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = document.getElementById("w-file").files[0];
    if (!f) return;
    const fd = new FormData();
    fd.append("file", f);
    fd.append("sender_name", document.getElementById("w-name").value);
    fd.append("sender_phone", document.getElementById("w-phone").value);
    fd.append("caption", document.getElementById("w-cap").value);
    const res = await api("/whatsapp/simulate/", { method: "POST", body: fd });
    state.statusBanner = `WhatsApp resume processed for ${res.candidate_name || res.candidate_code}!`;
    loadInboxView();
  };
}

async function loadProfileView(id) {
  const [c, hodRes] = await Promise.all([
    api(`/candidates/list/${id}/`),
    api("/candidates/hods/?page_size=200").catch(() => ({ results: [] })),
  ]);
  const hods = (hodRes.results || hodRes || []).filter((h) => h.is_active);
  const sr = c.screening_results[0];
  const resObj = c.resumes.find((r) => r.is_primary) || c.resumes[0];

  renderShell(`
    <div class="card flex-between mb-4">
      <div>
        <span class="badge">${esc(c.candidate_code)}</span>
        <span class="badge badge-${c.effective_classification}">${CLS_LABELS[c.effective_classification]}</span>
        <span class="badge">${c.ai_screening_score}/100 (${Math.round(c.screening_confidence)}% conf)</span>
        <h1 style="font-size:22px;font-weight:800;margin-top:8px;">${esc(c.full_name)}</h1>
        <p class="muted">${esc(c.manual_designation || c.current_designation)} at ${esc(c.current_company)} · ${esc(c.location)} · ${esc(c.phone)} · ${esc(c.email)}</p>
        ${c.assigned_hod_name ? `<p class="muted" style="margin-top:4px;"><strong>Interviewer / HOD:</strong> ${esc(c.assigned_hod_name)} (${esc(c.assigned_hod_department)}${c.assigned_hod_reporting_manager ? ` · Reporting Mgr: ${esc(c.assigned_hod_reporting_manager)}` : ""})</p>` : ""}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <select id="p-status" class="select" style="width:auto;">
          ${["NEW","SCREENED","UNDER_REVIEW","SHORTLISTED","INTERVIEW_SCHEDULED","OFFERED","HIRED","REJECTED"].map((s) => `<option value="${s}" ${c.hr_status === s ? "selected" : ""}>${s}</option>`).join("")}
        </select>
        <button id="p-rescreen" class="btn">Re-Screen</button>
        ${resObj ? `<button class="btn btn-gold" onclick="downloadProtected('${resObj.download_url}', '${esc(resObj.original_filename)}')">⬇ Download Resume</button>` : ""}
        <button id="p-delete" class="btn btn-danger">Delete</button>
      </div>
    </div>

    <div class="card mb-4" style="display:grid;grid-template-columns:1fr 1fr auto;gap:12px;align-items:end;">
      <div>
        <label class="kpi-label">Manual Designation (HR Entry)</label>
        <input id="p-manual-desig" class="input mt-2" value="${esc(c.manual_designation || "")}" placeholder="Write designation manually (e.g. Senior Diamond Assorter)..." />
      </div>
      <div>
        <label class="kpi-label">Assigned HOD / Interviewer (Department & Reporting Manager)</label>
        <select id="p-hod" class="select mt-2">
          <option value="">-- Select HOD from HOD Master --</option>
          ${hods.map((h) => `<option value="${h.id}" ${c.assigned_hod === h.id ? "selected" : ""}>${esc(h.name)} — ${esc(h.department)}${h.reporting_manager ? ` (Mgr: ${esc(h.reporting_manager)})` : ""}</option>`).join("")}
        </select>
      </div>
      <button id="p-save-hr" class="btn btn-primary">Save Designation & HOD</button>
    </div>

    <div class="grid-2 mb-4">
      <div class="card">
        <h3 class="mb-3">Explainable AI Score Breakdown (${esc(sr?.model_used || "")})</h3>
        <p class="muted mb-3">${esc(c.classification_reason)}</p>
        ${sr ? `<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;text-align:center;margin-bottom:12px;">
          <div class="card" style="padding:8px;"><div class="muted">Exp</div><strong>${sr.experience_points}/40</strong></div>
          <div class="card" style="padding:8px;"><div class="muted">Skills</div><strong>${sr.skills_points}/25</strong></div>
          <div class="card" style="padding:8px;"><div class="muted">Resp</div><strong>${sr.responsibilities_points}/20</strong></div>
          <div class="card" style="padding:8px;"><div class="muted">Certs</div><strong>${sr.certifications_points}/10</strong></div>
          <div class="card" style="padding:8px;"><div class="muted">Ach</div><strong>${sr.achievements_points}/5</strong></div>
        </div>
        <strong>Evidence:</strong><ul>${(sr.evidence || []).map((e) => `<li style="margin-left:16px;">${esc(e)}</li>`).join("")}</ul>
        <strong class="mt-2" style="display:block;">Missing Info:</strong><ul>${(sr.missing_information || []).map((m) => `<li style="margin-left:16px;color:var(--gold);">${esc(m)}</li>`).join("")}</ul>` : ""}
        <div class="mt-4" style="display:flex;gap:8px;">
          <select id="ov-cls" class="select" style="width:auto;">
            ${Object.entries(CLS_LABELS).map(([k, v]) => `<option value="${k}" ${c.effective_classification === k ? "selected" : ""}>${v}</option>`).join("")}
          </select>
          <input id="ov-reason" class="input" placeholder="HR override reason..." />
          <button id="ov-btn" class="btn btn-primary">Override</button>
        </div>
      </div>

      <div class="card">
        <h3 class="mb-3">Employment, Certifications & Notes</h3>
        ${c.employment_history.map((j) => `<div class="card mb-3" style="padding:10px;background:var(--surface-alt);">
          <strong>${esc(j.designation)} — ${esc(j.company_name)}</strong> (${esc(j.industry_type)} · ${j.duration_months}m)
          <div class="muted">${esc(j.start_date_text)} – ${esc(j.end_date_text)}</div>
          <div style="margin-top:4px;white-space:pre-line;">${esc(j.responsibilities)}</div>
        </div>`).join("")}
        <form id="note-form" class="mt-4">
          <textarea id="note-txt" class="textarea mb-3" placeholder="Add HR note..."></textarea>
          <button class="btn btn-primary" type="submit">Save HR Note</button>
        </form>
        <div class="mt-2">${c.notes.map((n) => `<div class="card mt-2" style="padding:8px;">${esc(n.note)}<div class="muted">${esc(n.author_name)}</div></div>`).join("")}</div>
      </div>
    </div>

    ${resObj ? `<div class="card">
      <h3 class="mb-3">Original Resume vs. Extracted Text (${esc(resObj.extraction_method)})</h3>
      <div class="grid-2">
        <iframe id="pdf-frame" style="width:100%;height:460px;border:1px solid var(--border);border-radius:8px;"></iframe>
        <pre style="height:460px;overflow:auto;padding:12px;background:var(--surface-alt);border-radius:8px;white-space:pre-wrap;font-size:11.5px;">${esc(resObj.extracted_text)}</pre>
      </div>
    </div>` : ""}`);

  if (resObj && resObj.mime_type === "application/pdf") {
    fetch(resObj.preview_url, { headers: { Authorization: `Bearer ${state.token}` } })
      .then((r) => r.blob())
      .then((b) => { const f = document.getElementById("pdf-frame"); if (f) f.src = URL.createObjectURL(b); });
  }
  document.getElementById("p-save-hr").onclick = async () => {
    const hodVal = document.getElementById("p-hod").value;
    await api(`/candidates/list/${id}/assign_hr_fields/`, {
      method: "POST",
      body: JSON.stringify({
        manual_designation: document.getElementById("p-manual-desig").value,
        assigned_hod: hodVal ? Number(hodVal) : null,
      }),
    });
    state.statusBanner = "Updated Manual Designation and HOD Interviewer.";
    loadProfileView(id);
  };
  document.getElementById("p-status").onchange = async (e) => {
    await api(`/candidates/list/${id}/update_status/`, { method: "POST", body: JSON.stringify({ hr_status: e.target.value }) });
    loadProfileView(id);
  };
  document.getElementById("p-rescreen").onclick = async () => {
    await api(`/candidates/list/${id}/rescreen/`, { method: "POST" });
    loadProfileView(id);
  };
  document.getElementById("ov-btn").onclick = async () => {
    await api(`/candidates/list/${id}/override_classification/`, {
      method: "POST",
      body: JSON.stringify({ classification: document.getElementById("ov-cls").value, reason: document.getElementById("ov-reason").value }),
    });
    loadProfileView(id);
  };
  document.getElementById("note-form").onsubmit = async (e) => {
    e.preventDefault();
    await api(`/candidates/list/${id}/notes/`, { method: "POST", body: JSON.stringify({ note: document.getElementById("note-txt").value }) });
    loadProfileView(id);
  };
  document.getElementById("p-delete").onclick = async () => {
    if (!confirm("Delete candidate record?")) return;
    await api(`/candidates/list/${id}/soft-delete/`, { method: "POST", body: JSON.stringify({ reason: "HR request" }) });
    navTo("candidates_all");
  };
}

async function loadJobMatchingView() {
  const jobs = await api("/candidates/jobs/");
  const saved = jobs.results || jobs;
  renderShell(`
    <h1 style="font-size:22px;font-weight:800;">Job Description Matching</h1>
    <p class="muted mb-4">Extract job requirements and rank candidates objectively on verified evidence</p>
    <div class="grid-2 mb-4">
      <form id="jd-form" class="card">
        <input id="jd-title" class="input mb-3" placeholder="Optional Job Title to save..." />
        <textarea id="jd-text" class="textarea mb-3" rows="5">Seeking a GIA certified Senior Diamond Grader with 4+ years experience in polished diamonds, 4Cs, diamond assortment, Rapaport pricing, and lab-grown diamonds (CVD/HPHT).</textarea>
        <button class="btn btn-primary" type="submit">Extract Requirements & Rank Candidates</button>
      </form>
      <div class="card">
        <h3 class="mb-3">Saved Job Descriptions</h3>
        ${saved.map((j) => `<div class="card mb-3" style="padding:10px;cursor:pointer;" onclick="runSavedJd(${j.id})"><strong>${esc(j.title)}</strong><div class="muted">${esc(j.department)} · ${esc(j.location)}</div></div>`).join("")}
      </div>
    </div>
    <div id="jd-results"></div>`);

  window.runSavedJd = async (jid) => {
    const res = await api("/candidates/jobs/match/", { method: "POST", body: JSON.stringify({ job_description_id: jid }) });
    renderJdMatches(res);
  };

  document.getElementById("jd-form").onsubmit = async (e) => {
    e.preventDefault();
    const res = await api("/candidates/jobs/match/", {
      method: "POST",
      body: JSON.stringify({ raw_text: document.getElementById("jd-text").value, title: document.getElementById("jd-title").value || undefined }),
    });
    renderJdMatches(res);
  };
}

function renderJdMatches(res) {
  document.getElementById("jd-results").innerHTML = `
    <div class="card table-wrap" style="padding:0;">
      <table>
        <thead><tr><th>Rank</th><th>Candidate</th><th>Classification</th><th>Match %</th><th>Rel. Exp</th><th>Matched Skills</th><th>Missing Requirements</th></tr></thead>
        <tbody>
          ${res.matches.map((m, i) => `<tr>
            <td><strong>#${i + 1}</strong></td>
            <td><a href="javascript:void(0)" onclick="navTo('profile', ${m.candidate_id})" style="font-weight:700;">${esc(m.full_name)}</a></td>
            <td><span class="badge badge-${m.classification}">${CLS_LABELS[m.classification] || m.classification}</span></td>
            <td style="font-weight:800;color:var(--emerald);">${m.match_score}%</td>
            <td>${m.relevant_experience_years}y</td>
            <td>${m.matched_skills.concat(m.matched_certifications).map((s) => `<span class="badge badge-C_BOTH">${esc(s)}</span>`).join(" ")}</td>
            <td class="muted">${m.missing_requirements.slice(0, 3).map(esc).join("; ")}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>`;
}

async function loadCompareView(idsStr) {
  const ids = String(idsStr || "").split(",").map(Number).filter(Boolean);
  if (ids.length < 2) {
    renderShell(`<div class="card">Select at least 2 candidates in All Candidates to compare.</div>`);
    return;
  }
  const res = await api("/candidates/list/compare/", { method: "POST", body: JSON.stringify({ candidate_ids: ids }) });
  const cands = res.candidates;
  renderShell(`
    <div class="flex-between mb-4">
      <h1 style="font-size:22px;font-weight:800;">Side-by-Side Candidate Comparison</h1>
      <button class="btn btn-primary" onclick="downloadProtected('/api/candidates/list/compare-report/?ids=${ids.join(",")}', 'candidate_comparison_report.csv')">⬇ Download Comparison CSV</button>
    </div>
    <div class="card table-wrap" style="padding:0;">
      <table>
        <thead><tr><th>Attribute</th>${cands.map((c) => `<th>${esc(c.full_name)} (${esc(c.candidate_code)})</th>`).join("")}</tr></thead>
        <tbody>
          <tr><td><strong>Classification</strong></td>${cands.map((c) => `<td><span class="badge badge-${c.effective_classification}">${CLS_LABELS[c.effective_classification]}</span></td>`).join("")}</tr>
          <tr><td><strong>AI Score</strong></td>${cands.map((c) => `<td><strong>${c.ai_screening_score}/100</strong></td>`).join("")}</tr>
          <tr><td><strong>Exp (Tot/Dia/Jew)</strong></td>${cands.map((c) => `<td>${c.total_experience_years}y / ${c.diamond_experience_years}y / ${c.jewellery_experience_years}y</td>`).join("")}</tr>
          <tr><td><strong>Role & Company</strong></td>${cands.map((c) => `<td>${esc(c.current_designation)} @ ${esc(c.current_company)}</td>`).join("")}</tr>
          <tr><td><strong>Certifications</strong></td>${cands.map((c) => `<td>${c.certifications.map((ct) => esc(ct.name)).join(", ") || "—"}</td>`).join("")}</tr>
          <tr><td><strong>Skills</strong></td>${cands.map((c) => `<td>${c.skills.map((s) => `<span class="badge">${esc(s.skill_name)}</span>`).join(" ")}</td>`).join("")}</tr>
        </tbody>
      </table>
    </div>`);
}

async function loadPipelineView() {
  const res = await api("/candidates/list/?page_size=100");
  const cands = res.results || [];
  const stages = ["NEW", "SCREENED", "UNDER_REVIEW", "SHORTLISTED", "INTERVIEW_SCHEDULED", "OFFERED"];
  renderShell(`
    <h1 style="font-size:22px;font-weight:800;">Interview & Hiring Pipeline</h1>
    <p class="muted mb-4">Recruitment workflow stages</p>
    <div class="pipeline-grid">
      ${stages.map((st) => {
        const items = cands.filter((c) => c.hr_status === st);
        return `<div class="card">
          <div class="flex-between mb-3"><strong>${st.replace("_", " ")}</strong><span class="badge">${items.length}</span></div>
          ${items.map((c) => `<div class="card mb-3" style="padding:10px;background:var(--surface-alt);cursor:pointer;" onclick="navTo('profile', ${c.id})">
            <strong>${esc(c.full_name)}</strong>
            <div class="muted">${esc(c.current_designation)}</div>
            <div style="color:var(--gold);font-weight:700;margin-top:4px;">${c.ai_screening_score}/100</div>
          </div>`).join("")}
        </div>`;
      }).join("")}
    </div>`);
}

async function loadHodMasterView() {
  const allRes = await api("/candidates/hods/?page_size=200");
  const allHods = allRes.results || allRes || [];
  const departments = [...new Set(allHods.map((h) => h.department).filter(Boolean))].sort();

  const filtered = allHods.filter((h) => {
    const q = (state.hodFilters.search || "").toLowerCase();
    const matchSearch = !q || h.name.toLowerCase().includes(q) || (h.designation || "").toLowerCase().includes(q) || (h.reporting_manager || "").toLowerCase().includes(q) || (h.email || "").toLowerCase().includes(q);
    const matchDept = !state.hodFilters.department || h.department === state.hodFilters.department;
    const matchActive = !state.hodFilters.activeOnly || h.is_active;
    return matchSearch && matchDept && matchActive;
  });

  renderShell(`
    <div class="flex-between mb-4">
      <div style="display:flex;align-items:baseline;gap:10px;">
        <h1 style="font-size:24px;font-weight:800;">HOD master</h1>
        <span style="font-size:18px;font-weight:600;color:var(--text-muted);">${allHods.length}</span>
      </div>
      <button id="add-hod-btn" class="btn btn-primary">+ Add HOD</button>
    </div>

    <div class="card mb-4" style="display:grid;grid-template-columns:1fr 220px auto;gap:12px;align-items:center;">
      <input id="hod-search" class="input" value="${esc(state.hodFilters.search)}" placeholder="Filter by HOD name..." />
      <select id="hod-dept" class="select">
        <option value="">All departments</option>
        ${departments.map((d) => `<option value="${esc(d)}" ${state.hodFilters.department === d ? "selected" : ""}>${esc(d)}</option>`).join("")}
      </select>
      <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;cursor:pointer;">
        <input id="hod-active-only" type="checkbox" ${state.hodFilters.activeOnly ? "checked" : ""} /> Active only
      </label>
    </div>

    <div class="card table-wrap" style="padding:0;">
      <table>
        <thead>
          <tr>
            <th>HOD</th>
            <th>Department</th>
            <th>Contact</th>
            <th>Open</th>
            <th>In progress</th>
            <th>Hired</th>
            <th>Status</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          ${filtered.map((h) => `
            <tr>
              <td>
                <strong>${esc(h.name)}</strong>
                <div class="muted">${esc(h.designation || "—")}${h.reporting_manager ? ` · Mgr: ${esc(h.reporting_manager)}` : ""}</div>
              </td>
              <td>${esc(h.department)}</td>
              <td>
                <div>${esc(h.email || "—")}</div>
                <div class="muted">${esc(h.phone || "")}</div>
              </td>
              <td><strong>${h.open_count ?? 0}</strong></td>
              <td><strong>${h.in_progress_count ?? 0}</strong></td>
              <td><strong>${h.hired_count ?? 0}</strong></td>
              <td><span class="badge ${h.is_active ? "badge-C_BOTH" : "badge-F_NON_RELEVANT"}">${h.is_active ? "Active" : "Inactive"}</span></td>
              <td style="text-align:right;white-space:nowrap;">
                <button class="btn" onclick="openHodCandidates(${h.id})">Candidates (${h.total_candidates ?? 0})</button>
                <button class="btn" style="margin-left:6px;" onclick="openHodModal(${h.id})">Edit</button>
              </td>
            </tr>`).join("") || `<tr><td colspan="8" style="text-align:center;padding:28px;" class="muted">No HODs added yet. Click "+ Add HOD" to create your first department head / reporting manager.</td></tr>`}
        </tbody>
      </table>
    </div>

    <div id="hod-modal" style="display:none;position:fixed;inset:0;background:rgba(10,17,32,0.55);z-index:60;align-items:center;justify-content:center;padding:16px;">
      <div class="card" style="width:100%;max-width:480px;padding:24px;">
        <div class="flex-between mb-3">
          <h3 id="hod-modal-title" style="font-size:17px;font-weight:800;">Add HOD</h3>
          <button class="btn" onclick="closeHodModal()">✕</button>
        </div>
        <form id="hod-form">
          <input type="hidden" id="hm-id" />
          <label class="kpi-label">HOD Name *</label>
          <input id="hm-name" class="input mt-2 mb-3" placeholder="e.g. Rajesh Kulkarni" required />
          <label class="kpi-label">Title / Designation</label>
          <input id="hm-desig" class="input mt-2 mb-3" placeholder="e.g. Head - Production / CFO" />
          <label class="kpi-label">Department *</label>
          <input id="hm-dept" class="input mt-2 mb-3" placeholder="e.g. Diamond Grading, Production, Jewellery CAD" required />
          <label class="kpi-label">Reporting Manager (Takes Interview)</label>
          <input id="hm-mgr" class="input mt-2 mb-3" placeholder="e.g. Vikram Shah / Same as HOD" />
          <div class="grid-2" style="gap:10px;">
            <div>
              <label class="kpi-label">Email</label>
              <input id="hm-email" type="email" class="input mt-2 mb-3" placeholder="hod@company.com" />
            </div>
            <div>
              <label class="kpi-label">Phone</label>
              <input id="hm-phone" class="input mt-2 mb-3" placeholder="98220 41107" />
            </div>
          </div>
          <label style="display:flex;align-items:center;gap:8px;margin-bottom:16px;font-size:12.5px;">
            <input id="hm-active" type="checkbox" checked /> Active (available for interview assignment)
          </label>
          <div class="flex-between">
            <button type="button" id="hm-delete-btn" class="btn btn-danger" style="display:none;">Delete HOD</button>
            <div style="display:flex;gap:8px;margin-left:auto;">
              <button type="button" class="btn" onclick="closeHodModal()">Cancel</button>
              <button type="submit" class="btn btn-primary">Save HOD</button>
            </div>
          </div>
        </form>
      </div>
    </div>`);

  window._allHodsCache = allHods;
  document.getElementById("add-hod-btn").onclick = () => window.openHodModal(null);
  document.getElementById("hod-search").oninput = (e) => { state.hodFilters.search = e.target.value; loadHodMasterView(); };
  document.getElementById("hod-dept").onchange = (e) => { state.hodFilters.department = e.target.value; loadHodMasterView(); };
  document.getElementById("hod-active-only").onchange = (e) => { state.hodFilters.activeOnly = e.target.checked; loadHodMasterView(); };

  document.getElementById("hod-form").onsubmit = async (e) => {
    e.preventDefault();
    const hid = document.getElementById("hm-id").value;
    const payload = {
      name: document.getElementById("hm-name").value.trim(),
      designation: document.getElementById("hm-desig").value.trim(),
      department: document.getElementById("hm-dept").value.trim(),
      reporting_manager: document.getElementById("hm-mgr").value.trim(),
      email: document.getElementById("hm-email").value.trim(),
      phone: document.getElementById("hm-phone").value.trim(),
      is_active: document.getElementById("hm-active").checked,
    };
    if (hid) {
      await api(`/candidates/hods/${hid}/`, { method: "PATCH", body: JSON.stringify(payload) });
      state.statusBanner = `Updated HOD: ${payload.name}`;
    } else {
      await api("/candidates/hods/", { method: "POST", body: JSON.stringify(payload) });
      state.statusBanner = `Created HOD: ${payload.name}`;
    }
    window.closeHodModal();
    loadHodMasterView();
  };

  document.getElementById("hm-delete-btn").onclick = async () => {
    const hid = document.getElementById("hm-id").value;
    if (!hid || !confirm("Delete this HOD from HOD Master?")) return;
    await api(`/candidates/hods/${hid}/`, { method: "DELETE" });
    window.closeHodModal();
    loadHodMasterView();
  };
}

window.openHodModal = (hid) => {
  const modal = document.getElementById("hod-modal");
  const item = hid ? (window._allHodsCache || []).find((x) => x.id === hid) : null;
  document.getElementById("hod-modal-title").textContent = item ? `Edit HOD — ${item.name}` : "Add HOD";
  document.getElementById("hm-id").value = item ? item.id : "";
  document.getElementById("hm-name").value = item ? item.name : "";
  document.getElementById("hm-desig").value = item ? (item.designation || "") : "";
  document.getElementById("hm-dept").value = item ? (item.department || "") : "";
  document.getElementById("hm-mgr").value = item ? (item.reporting_manager || "") : "";
  document.getElementById("hm-email").value = item ? (item.email || "") : "";
  document.getElementById("hm-phone").value = item ? (item.phone || "") : "";
  document.getElementById("hm-active").checked = item ? !!item.is_active : true;
  document.getElementById("hm-delete-btn").style.display = item ? "inline-flex" : "none";
  modal.style.display = "flex";
};

window.closeHodModal = () => {
  const modal = document.getElementById("hod-modal");
  if (modal) modal.style.display = "none";
};

window.openHodCandidates = (hid) => {
  state.filters.hod = String(hid);
  navTo("candidates_all");
};

async function loadSettingsView() {
  const [skRes, cfg, st] = await Promise.all([
    api("/taxonomy/skills/?page_size=200"),
    api("/taxonomy/scoring-config/active/"),
    api("/screening/status/"),
  ]);
  const skills = skRes.results || skRes;
  renderShell(`
    <h1 style="font-size:22px;font-weight:800;">Settings & Configurable Industry Taxonomy</h1>
    <p class="muted mb-4">Manage AI model, scoring weights, and diamond/jewellery skill keywords without code changes</p>
    <div class="grid-3 mb-4">
      <div class="card"><div class="kpi-label">Active AI Engine</div><div class="mt-2"><strong>${esc(st.active_model)}</strong></div></div>
      <div class="card"><div class="kpi-label">WhatsApp Integration</div><div class="mt-2"><strong>${st.whatsapp_mock_mode ? "Mock Simulator Mode" : "Live Cloud API"}</strong></div></div>
      <div class="card"><div class="kpi-label">Scoring Weights Sum</div><div class="mt-2"><strong>${cfg.total_weight} / 100</strong></div></div>
    </div>
    <div class="card mb-4">
      <h3 class="mb-3">Industry Knowledge Taxonomy (${skills.length} Keywords)</h3>
      <form id="add-skill-form" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
        <input id="sk-name" class="input" style="flex:1;min-width:200px;" placeholder="New keyword (e.g. Fancy Color Diamonds)..." />
        <select id="sk-cat" class="select" style="width:auto;"><option value="DIAMOND">DIAMOND</option><option value="JEWELLERY">JEWELLERY</option><option value="BOTH">BOTH</option></select>
        <button class="btn btn-gold" type="submit">+ Add Keyword</button>
      </form>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px;max-height:360px;overflow-y:auto;">
        ${skills.map((s) => `<div class="card flex-between" style="padding:8px 10px;">
          <span><strong>${esc(s.name)}</strong> <span class="badge">${s.category}</span></span>
          <button class="btn btn-danger" style="padding:2px 8px;" onclick="delSkill(${s.id})">×</button>
        </div>`).join("")}
      </div>
    </div>`);

  document.getElementById("add-skill-form").onsubmit = async (e) => {
    e.preventDefault();
    const name = document.getElementById("sk-name").value.trim();
    if (!name) return;
    await api("/taxonomy/skills/", { method: "POST", body: JSON.stringify({ name, category: document.getElementById("sk-cat").value, weight: 1.5 }) });
    loadSettingsView();
  };
  window.delSkill = async (sid) => {
    await api(`/taxonomy/skills/${sid}/`, { method: "DELETE" });
    loadSettingsView();
  };
}

async function render() {
  const appEl = document.getElementById("app");
  if (!state.token) { renderLogin(); return; }
  if (!state.user) {
    appEl.innerHTML = `<div style="padding:40px;text-align:center;color:var(--text-muted);">Loading Diamond Talent Intelligence...</div>`;
    try {
      state.user = await api("/auth/me/");
      const nRes = await api("/candidates/notifications/").catch(() => []);
      state.notifications = Array.isArray(nRes) ? nRes : (nRes.results || []);
    } catch {
      renderLogin();
      return;
    }
  }
  try {
    switch (state.route) {
      case "dashboard": return await loadDashboardView();
      case "inbox": return await loadInboxView();
      case "candidates_all": return await loadCandidatesView("all");
      case "candidates_diamond": return await loadCandidatesView("diamond");
      case "candidates_jewellery": return await loadCandidatesView("jewellery");
      case "candidates_both": return await loadCandidatesView("both");
      case "candidates_shortlisted": return await loadCandidatesView("shortlisted");
      case "profile": return await loadProfileView(state.routeArg);
      case "compare": return await loadCompareView(state.routeArg);
      case "job_matching": return await loadJobMatchingView();
      case "pipeline": return await loadPipelineView();
      case "hod_master": return await loadHodMasterView();
      case "analytics": return await loadDashboardView();
      case "settings": return await loadSettingsView();
      default: return await loadDashboardView();
    }
  } catch (err) {
    appEl.innerHTML = `<div class="login-wrap"><div class="login-card"><h2>Unable to render view</h2><p class="muted mt-2 mb-4">${esc(err?.message || err)}</p><button class="btn btn-primary" onclick="localStorage.removeItem('dti_access_token');location.reload();">Reset Session & Reload</button></div></div>`;
  }
}

render();
