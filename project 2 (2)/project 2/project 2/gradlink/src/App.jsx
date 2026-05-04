import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useApp } from './context/AppContext.jsx';
import LandingPage from './pages/LandingPage.jsx';
import AuthPage from './pages/AuthPage.jsx';
import OnboardingPage from './pages/OnboardingPage.jsx';
import DashboardLayout from './layouts/DashboardLayout.jsx';
import RecruiterLayout from './layouts/RecruiterLayout.jsx';
import AdminLayout from './layouts/AdminLayout.jsx';
import DashboardPage from './pages/dashboard/DashboardPage.jsx';
import CVAnalysisPage from './pages/dashboard/CVAnalysisPage.jsx';
import SkillGapsPage from './pages/dashboard/SkillGapsPage.jsx';
import SkillRoadmapPage from './pages/dashboard/SkillRoadmapPage.jsx';
import LearningPathsPage from './pages/dashboard/LearningPathsPage.jsx';
import CVEnhancePage from './pages/dashboard/CVEnhancePage.jsx';
import GrowthPage from './pages/dashboard/GrowthPage.jsx';
import SettingsPage from './pages/dashboard/SettingsPage.jsx';
import JobBoardPage from './pages/dashboard/JobBoardPage.jsx';
import JobDetailPage from './pages/dashboard/JobDetailPage.jsx';
import InterviewPage from './pages/dashboard/InterviewPage.jsx';
import RecruiterInboxPage from './pages/dashboard/RecruiterInboxPage.jsx';
import RecruiterDashboardPage from './pages/recruiter/RecruiterDashboardPage.jsx';
import RecruiterApplicantsInboxPage from './pages/recruiter/RecruiterApplicantsInboxPage.jsx';
import RecruiterApplicantProfilePage from './pages/recruiter/RecruiterApplicantProfilePage.jsx';
import PostJobPage from './pages/recruiter/PostJobPage.jsx';
import MyJobsPage from './pages/recruiter/MyJobsPage.jsx';
import JobApplicantsPage from './pages/recruiter/JobApplicantsPage.jsx';
import RecruiterSettingsPage from './pages/recruiter/RecruiterSettingsPage.jsx';
import ChatWidget from './components/ChatWidget.jsx';
import ToastContainer from './components/ToastContainer.jsx';

// Admin pages (lazy-loaded for performance)
import AdminDashboardPage from './pages/admin/AdminDashboardPage.jsx';
import UserManagementPage from './pages/admin/UserManagementPage.jsx';
import UserDetailPage from './pages/admin/UserDetailPage.jsx';
import JobManagementPage from './pages/admin/JobManagementPage.jsx';
import MatchingControlPage from './pages/admin/MatchingControlPage.jsx';
import InterviewControlPage from './pages/admin/InterviewControlPage.jsx';
import AnalyticsPage from './pages/admin/AnalyticsPage.jsx';
import ContentManagementPage from './pages/admin/ContentManagementPage.jsx';
import NotificationsPage from './pages/admin/NotificationsPage.jsx';
import AuditLogPage from './pages/admin/AuditLogPage.jsx';
import SystemConfigPage from './pages/admin/SystemConfigPage.jsx';

const getRoleHome = (user) => {
  if (!user) return '/auth';
  if (['admin', 'super_admin'].includes(user.role)) return '/admin';
  if (user.role === 'recruiter') return '/recruiter';
  if (!user.onboardingComplete) return '/onboarding';
  return '/dashboard';
};

function FullscreenLoader() {
  return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--bg-primary)' }}><div className="spin" style={{ width: 32, height: 32, border: '3px solid var(--surface-3)', borderTopColor: 'var(--primary-500)', borderRadius: '50%' }} /></div>;
}

function CandidateRoute({ children }) {
  const { state } = useApp();
  if (state.authLoading) return <FullscreenLoader />;
  if (!state.isAuthenticated) return <Navigate to="/auth" replace />;
  if (state.user?.role !== 'user') return <Navigate to={getRoleHome(state.user)} replace />;
  if (!state.user?.onboardingComplete) return <Navigate to="/onboarding" replace />;
  return children;
}

function RecruiterRoute({ children }) {
  const { state } = useApp();
  if (state.authLoading) return <FullscreenLoader />;
  if (!state.isAuthenticated) return <Navigate to="/auth" replace />;
  if (state.user?.role !== 'recruiter') return <Navigate to={getRoleHome(state.user)} replace />;
  return children;
}

function AdminRoute({ children }) {
  const { state } = useApp();
  if (state.authLoading) return <FullscreenLoader />;
  if (!state.isAuthenticated) return <Navigate to="/auth" replace />;
  if (!['admin', 'super_admin'].includes(state.user?.role)) return <Navigate to={getRoleHome(state.user)} replace />;
  return children;
}

function OnboardingGuard({ children }) {
  const { state } = useApp();
  if (state.authLoading) return <FullscreenLoader />;
  if (!state.isAuthenticated) return <Navigate to="/auth" replace />;
  if (state.user?.role !== 'user') return <Navigate to={getRoleHome(state.user)} replace />;
  const activeOnboardingMode =
    typeof window !== 'undefined' ? window.sessionStorage.getItem('gradlink_onboarding_mode') : null;
  if (state.user?.onboardingComplete && activeOnboardingMode !== 'chat') {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

function AuthRoute({ children }) {
  const { state } = useApp();
  const location = useLocation();
  if (state.authLoading) return <FullscreenLoader />;
  const explicitMode = new URLSearchParams(location.search).get('mode');
  if (state.isAuthenticated && !explicitMode) return <Navigate to={getRoleHome(state.user)} replace />;
  return children;
}

export default function App() {
  const { state } = useApp();

  return (
    <>
      <Routes>
        <Route path="/index.html" element={<Navigate to="/" replace />} />
        <Route path="/" element={<LandingPage />} />
        <Route
          path="/auth"
          element={
            <AuthRoute>
              <AuthPage />
            </AuthRoute>
          }
        />
        <Route
          path="/onboarding"
          element={
            <OnboardingGuard>
              <OnboardingPage />
            </OnboardingGuard>
          }
        />
        {/* Candidate Dashboard */}
        <Route
          path="/dashboard"
          element={
            <CandidateRoute>
              <DashboardLayout />
            </CandidateRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="profile" element={<SettingsPage />} />
          <Route path="cv-analysis" element={<CVAnalysisPage />} />
          <Route path="skill-gaps" element={<SkillGapsPage />} />
          <Route path="roadmap" element={<SkillRoadmapPage />} />
          <Route path="learning" element={<LearningPathsPage />} />
          <Route path="cv-enhance" element={<Navigate to="/dashboard/cv-export" replace />} />
          <Route path="cv-export" element={<CVEnhancePage />} />
          <Route path="growth" element={<GrowthPage />} />
          <Route path="jobs" element={<JobBoardPage />} />
          <Route path="jobs/:jobId" element={<JobDetailPage />} />
          <Route path="jobs/:jobId/interview" element={<InterviewPage />} />
          <Route path="inbox" element={<RecruiterInboxPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        {/* Recruiter Dashboard */}
        <Route
          path="/recruiter"
          element={
            <RecruiterRoute>
              <RecruiterLayout />
            </RecruiterRoute>
          }
        >
          <Route index element={<RecruiterDashboardPage />} />
          <Route path="profile" element={<RecruiterSettingsPage />} />
          <Route path="post-job" element={<PostJobPage />} />
          <Route path="my-jobs" element={<MyJobsPage />} />
          <Route path="my-jobs/:jobId/edit" element={<PostJobPage />} />
          <Route path="inbox" element={<RecruiterApplicantsInboxPage />} />
          <Route path="my-jobs/:jobId/applicants" element={<JobApplicantsPage />} />
          <Route path="my-jobs/:jobId/applicants/:appId" element={<RecruiterApplicantProfilePage />} />
          <Route path="settings" element={<RecruiterSettingsPage />} />
        </Route>
        {/* Admin Dashboard */}
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminLayout />
            </AdminRoute>
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="users" element={<UserManagementPage />} />
          <Route path="users/:id" element={<UserDetailPage />} />
          <Route path="jobs" element={<JobManagementPage />} />
          <Route path="matching" element={<MatchingControlPage />} />
          <Route path="interviews" element={<InterviewControlPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="content" element={<ContentManagementPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="logs" element={<AuditLogPage />} />
          <Route path="settings" element={<SystemConfigPage />} />
        </Route>
      </Routes>
      {state.user?.role !== 'recruiter' && !['admin', 'super_admin'].includes(state.user?.role) && <ChatWidget />}
      <ToastContainer />
    </>
  );
}
