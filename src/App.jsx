import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./components/layout/AppShell.jsx";
import ProtectedRoute from "./auth/ProtectedRoute.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import ProjectsPage from "./pages/ProjectsPage.jsx";
import ProjectOverviewPage from "./pages/ProjectOverviewPage.jsx";
import WeeklyWorkspacePage from "./pages/WeeklyWorkspacePage.jsx";
import DailyEditorPage from "./pages/DailyEditorPage.jsx";
import ReportDetailPage from "./pages/ReportDetailPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import ProgressPage from "./pages/ProgressPage.jsx";
import IssuesPage from "./pages/IssuesPage.jsx";
import SafetyPage from "./pages/SafetyPage.jsx";
import QualityPage from "./pages/QualityPage.jsx";
import StakeholdersPage from "./pages/StakeholdersPage.jsx";
import DocumentsPage from "./pages/DocumentsPage.jsx";
import HistoryPage from "./pages/HistoryPage.jsx";
import PprListPage from "./pages/PprListPage.jsx";
import PprDetailPage from "./pages/PprDetailPage.jsx";
import UsersPage from "./pages/UsersPage.jsx";
import TemplatesPage from "./pages/TemplatesPage.jsx";
import TemplateEditorPage from "./pages/TemplateEditorPage.jsx";
import SectionConfigPage from "./pages/SectionConfigPage.jsx";
import PermissionsPage from "./pages/PermissionsPage.jsx";
import MembersPage from "./pages/MembersPage.jsx";
import ReportingConfigPage from "./pages/ReportingConfigPage.jsx";
import BrandingPage from "./pages/BrandingPage.jsx";
import SettingsPage from "./pages/SettingsPage.jsx";
import ProjectWizardPage from "./pages/ProjectWizardPage.jsx";


// Routes follow the outline's sitemap. Permission guards here are a convenience; the API enforces every rule.
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route element={<ProtectedRoute permission="project.create" />}><Route path="projects/new" element={<ProjectWizardPage />} /></Route>
          <Route path="projects/:pid" element={<ProjectOverviewPage />} />
          <Route path="projects/:pid/weeks/:wid" element={<WeeklyWorkspacePage />} />
          <Route element={<ProtectedRoute permission="progress.view" />}>
            <Route path="projects/:pid/progress" element={<ProgressPage />} />
            <Route path="projects/:pid/progress-reports" element={<PprListPage />} />
            <Route path="projects/:pid/progress-reports/:prid" element={<PprDetailPage />} />
          </Route>
          <Route path="projects/:pid/issues" element={<IssuesPage />} />
          <Route path="projects/:pid/safety" element={<SafetyPage />} />
          <Route path="projects/:pid/quality" element={<QualityPage />} />
          <Route path="projects/:pid/stakeholders" element={<StakeholdersPage />} />
          <Route path="projects/:pid/documents" element={<DocumentsPage />} />
          <Route element={<ProtectedRoute permission="audit.view" />}><Route path="projects/:pid/history" element={<HistoryPage />} /></Route>
          <Route element={<ProtectedRoute permission="section.admin" />}>
            <Route path="projects/:pid/admin/sections" element={<SectionConfigPage />} />
            <Route path="projects/:pid/admin/permissions" element={<PermissionsPage />} />
            <Route path="admin/templates" element={<TemplatesPage />} />
            <Route path="admin/templates/:id" element={<TemplateEditorPage />} />
          </Route>
          <Route element={<ProtectedRoute permission="project.edit" />}>
            <Route path="projects/:pid/admin/members" element={<MembersPage />} />
            <Route path="projects/:pid/admin/reporting" element={<ReportingConfigPage />} />
            <Route path="projects/:pid/admin/branding" element={<BrandingPage />} />
          </Route>
          <Route element={<ProtectedRoute permission="user.manage" />}><Route path="admin/users" element={<UsersPage />} /></Route>
          <Route path="reports/:rid/edit" element={<DailyEditorPage />} />
          <Route path="reports/:rid" element={<ReportDetailPage />} />
          <Route path="reports/:rid/review" element={<ReportDetailPage />} />
          <Route path="home" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
