import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Diamond, Lock, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("Admin@12345");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(username, password);
      navigate("/");
    } catch (err: any) {
      setError(err.message || "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-navy-950 via-navy-900 to-slate-900 p-6">
      <div className="w-full max-w-md bg-white dark:bg-navy-900 rounded-2xl border border-slate-200 dark:border-navy-700 shadow-2xl p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-gold-400 to-gold-600 flex items-center justify-center text-navy-950 shadow">
            <Diamond className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-navy-900 dark:text-white">DIAMOND TALENT INTELLIGENCE</h1>
            <p className="text-xs text-gold-600 dark:text-gold-400 font-medium">AI Recruitment & WhatsApp Screening</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 text-sm focus:outline-none focus:ring-2 focus:ring-gold-500"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 text-sm focus:outline-none focus:ring-2 focus:ring-gold-500"
              required
            />
          </div>
          {error && <p className="text-xs text-red-600 font-medium">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white font-semibold text-sm flex items-center justify-center gap-2 transition"
          >
            <Lock className="w-4 h-4 text-gold-400" />
            {loading ? "Authenticating..." : "Sign In to Recruitment Workspace"}
          </button>
        </form>

        <div className="mt-6 p-3.5 rounded-xl bg-slate-50 dark:bg-navy-800 border border-slate-200 dark:border-navy-700 text-xs text-slate-600 dark:text-slate-300 space-y-1">
          <div className="flex items-center gap-1.5 font-semibold text-navy-900 dark:text-white">
            <ShieldCheck className="w-4 h-4 text-gold-500" /> Demo Accounts (RBAC)
          </div>
          <p>Admin: <code>admin</code> / <code>Admin@12345</code></p>
          <p>Recruiter: <code>recruiter</code> / <code>Recruiter@12345</code></p>
          <p>Viewer: <code>viewer</code> / <code>Viewer@12345</code></p>
        </div>
      </div>
    </div>
  );
};
