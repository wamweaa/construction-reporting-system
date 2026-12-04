import { renderToString } from "react-dom/server";
import { AuthContext } from "../src/auth/AuthContext.jsx";
import LoginPage from "../src/pages/LoginPage.jsx";
import DashboardPage from "../src/pages/DashboardPage.jsx";
import ProjectsPage from "../src/pages/ProjectsPage.jsx";
import ProjectOverviewPage from "../src/pages/ProjectOverviewPage.jsx";
import WeeklyWorkspacePage from "../src/pages/WeeklyWorkspacePage.jsx";
import DailyEditorPage from "../src/pages/DailyEditorPage.jsx";
import ReportDetailPage from "../src/pages/ReportDetailPage.jsx";
import NotFoundPage from "../src/pages/NotFoundPage.jsx";
import ProgressPage from "../src/pages/ProgressPage.jsx";
import IssuesPage from "../src/pages/IssuesPage.jsx";
import SafetyPage from "../src/pages/SafetyPage.jsx";
import QualityPage from "../src/pages/QualityPage.jsx";
import StakeholdersPage from "../src/pages/StakeholdersPage.jsx";
import DocumentsPage from "../src/pages/DocumentsPage.jsx";
import HistoryPage from "../src/pages/HistoryPage.jsx";
import PprListPage from "../src/pages/PprListPage.jsx";
import PprDetailPage from "../src/pages/PprDetailPage.jsx";
import UsersPage from "../src/pages/UsersPage.jsx";
import TemplatesPage from "../src/pages/TemplatesPage.jsx";
import TemplateEditorPage from "../src/pages/TemplateEditorPage.jsx";
import SectionConfigPage from "../src/pages/SectionConfigPage.jsx";
import PermissionsPage from "../src/pages/PermissionsPage.jsx";
import MembersPage from "../src/pages/MembersPage.jsx";
import ReportingConfigPage from "../src/pages/ReportingConfigPage.jsx";
import BrandingPage from "../src/pages/BrandingPage.jsx";
import SettingsPage from "../src/pages/SettingsPage.jsx";
import ProjectWizardPage from "../src/pages/ProjectWizardPage.jsx";
import AppShell from "../src/components/layout/AppShell.jsx";
import DailyCard from "../src/components/report/DailyCard.jsx";
import Modal from "../src/components/ui/Modal.jsx";
import ErrorState from "../src/components/ui/ErrorState.jsx";

const PAGES = { ProgressPage, IssuesPage, SafetyPage, QualityPage, StakeholdersPage, DocumentsPage, HistoryPage, PprListPage, PprDetailPage, UsersPage, TemplatesPage, TemplateEditorPage, SectionConfigPage, PermissionsPage, MembersPage, ReportingConfigPage, BrandingPage, SettingsPage, ProjectWizardPage, LoginPage, DashboardPage, ProjectsPage, ProjectOverviewPage, WeeklyWorkspacePage, DailyEditorPage, ReportDetailPage, NotFoundPage, AppShell };

export function render(name, { user = null, props = {} } = {}) {
  const Page = PAGES[name];
  const value = { user, status: user ? "authed" : "anon", login: async () => {}, logout: async () => {} };
  return renderToString(<AuthContext.Provider value={value}><Page {...props} /></AuthContext.Provider>);
}

export const renderCard = (card) => renderToString(<ul><DailyCard card={card} onCreate={() => {}} /></ul>);
export const renderModal = () => renderToString(<Modal title="Approve" onClose={() => {}}><p>Sure?</p></Modal>);
export const renderError = (error, retry) => renderToString(<ErrorState error={error} onRetry={retry ? () => {} : undefined} />);

export { ApiError } from "../src/lib/errors.js";
