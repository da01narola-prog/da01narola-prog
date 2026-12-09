import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { CandidateProfilePage } from "./pages/CandidateProfilePage";
import { CandidatesPage } from "./pages/CandidatesPage";
import { ComparePage } from "./pages/ComparePage";
import { DashboardPage } from "./pages/DashboardPage";
import { HODMasterPage } from "./pages/HODMasterPage";
import { JobMatchingPage } from "./pages/JobMatchingPage";
import { LoginPage } from "./pages/LoginPage";
import { PipelinePage } from "./pages/PipelinePage";
import { ResumeInboxPage } from "./pages/ResumeInboxPage";
import { SettingsPage } from "./pages/SettingsPage";

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-10 text-center text-sm">Loading session...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Layout>{children}</Layout>;
};

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
            <Route path="/inbox" element={<ProtectedRoute><ResumeInboxPage /></ProtectedRoute>} />
            <Route path="/candidates" element={<ProtectedRoute><CandidatesPage presetMode="ALL" title="All Candidates" /></ProtectedRoute>} />
            <Route path="/candidates/diamond" element={<ProtectedRoute><CandidatesPage presetMode="DIAMOND" title="Diamond Industry Candidates" /></ProtectedRoute>} />
            <Route path="/candidates/jewellery" element={<ProtectedRoute><CandidatesPage presetMode="JEWELLERY" title="Jewellery Industry Candidates" /></ProtectedRoute>} />
            <Route path="/candidates/both" element={<ProtectedRoute><CandidatesPage presetMode="BOTH" title="Both Diamond & Jewellery Candidates" /></ProtectedRoute>} />
            <Route path="/candidates/shortlisted" element={<ProtectedRoute><CandidatesPage presetMode="SHORTLISTED" title="Shortlisted Candidates" /></ProtectedRoute>} />
            <Route path="/candidates/:id" element={<ProtectedRoute><CandidateProfilePage /></ProtectedRoute>} />
            <Route path="/compare" element={<ProtectedRoute><ComparePage /></ProtectedRoute>} />
            <Route path="/job-matching" element={<ProtectedRoute><JobMatchingPage /></ProtectedRoute>} />
            <Route path="/pipeline" element={<ProtectedRoute><PipelinePage /></ProtectedRoute>} />
            <Route path="/hod-master" element={<ProtectedRoute><HODMasterPage /></ProtectedRoute>} />
            <Route path="/analytics" element={<ProtectedRoute><AnalyticsPage /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
