import React, { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Bell,
  Briefcase,
  CheckCircle2,
  Diamond,
  Gem,
  Inbox,
  Layers,
  LayoutDashboard,
  LogOut,
  Moon,
  Search,
  Settings,
  Sun,
  Users,
  GitBranch,
} from "lucide-react";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/inbox", label: "Resume Inbox", icon: Inbox },
  { to: "/candidates", label: "All Candidates", icon: Users },
  { to: "/candidates/diamond", label: "Diamond Candidates", icon: Diamond },
  { to: "/candidates/jewellery", label: "Jewellery Candidates", icon: Gem },
  { to: "/candidates/both", label: "Both Industries", icon: Layers },
  { to: "/candidates/shortlisted", label: "Shortlisted", icon: CheckCircle2 },
  { to: "/job-matching", label: "Job Matching", icon: Briefcase },
  { to: "/pipeline", label: "Interview Pipeline", icon: GitBranch },
  { to: "/hod-master", label: "HOD Master", icon: Users },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/settings", label: "Settings", icon: Settings },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const navigate = useNavigate();
  const [globalSearch, setGlobalSearch] = useState("");
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifs, setShowNotifs] = useState(false);

  useEffect(() => {
    apiFetch<any>("/candidates/notifications/")
      .then((d) => setNotifications(Array.isArray(d) ? d : (d.results || [])))
      .catch(() => {});
  }, []);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (globalSearch.trim()) {
      navigate(`/candidates?search=${encodeURIComponent(globalSearch.trim())}`);
    }
  };

  const markAllRead = async () => {
    await apiFetch("/candidates/notifications/mark-read/", { method: "POST", body: JSON.stringify({}) });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-navy-950">
      {/* Enterprise Sidebar */}
      <aside className="w-64 shrink-0 bg-navy-900 text-slate-200 flex flex-col border-r border-navy-800">
        <div className="px-5 py-5 border-b border-navy-800 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-gold-400 to-gold-600 flex items-center justify-center text-navy-950 font-bold shadow">
            <Diamond className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-wide text-white">DIAMOND TALENT</div>
            <div className="text-[11px] uppercase tracking-widest text-gold-400">Intelligence ATS</div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/" || to === "/candidates"}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                  isActive
                    ? "bg-gold-500/15 text-gold-400 border border-gold-500/30"
                    : "text-slate-300 hover:bg-navy-800 hover:text-white"
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-navy-800">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-white">{user?.username}</p>
              <p className="text-[11px] text-gold-400">{user?.role}</p>
            </div>
            <button
              onClick={logout}
              title="Sign Out"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-navy-800"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white dark:bg-navy-900 border-b border-slate-200 dark:border-navy-800 px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search candidates, GIA/IGI, companies, skills..."
              className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-gold-500"
            />
          </form>

          <div className="flex items-center gap-3">
            <button
              onClick={toggle}
              className="p-2 rounded-lg border border-slate-200 dark:border-navy-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-navy-800"
              title="Toggle Light / Dark Mode"
            >
              {dark ? <Sun className="w-4 h-4 text-gold-400" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="relative">
              <button
                onClick={() => setShowNotifs((s) => !s)}
                className="p-2 rounded-lg border border-slate-200 dark:border-navy-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-navy-800 relative"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-gold-500 text-navy-950 text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifs && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-xl shadow-xl p-3 z-30">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Notifications</span>
                    <button onClick={markAllRead} className="text-xs text-gold-600 hover:underline">
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto space-y-2">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">No notifications</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => {
                            if (n.candidate) navigate(`/candidates/${n.candidate}`);
                            setShowNotifs(false);
                          }}
                          className={`p-2.5 rounded-lg text-xs cursor-pointer border ${
                            n.is_read
                              ? "border-slate-100 dark:border-navy-800 opacity-75"
                              : "border-gold-200 bg-amber-50/40 dark:bg-navy-800"
                          }`}
                        >
                          <p className="font-semibold text-navy-900 dark:text-white">{n.title}</p>
                          <p className="text-slate-600 dark:text-slate-300 mt-0.5">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
};
