import { NavLink, useMatch } from "react-router-dom";
import Icon from "../ui/Icon.jsx";
import { useAuth } from "../../auth/AuthContext.jsx";
import { accountNav, adminNav, mainNav, projectAdminNav, projectNav } from "../../lib/permissions.js";
import { useProject } from "../../api/hooks.js";

function Item({ item, collapsed, onNavigate }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        `flex min-h-[44px] items-center gap-3 rounded-md px-3 py-2 text-[14px] font-medium transition-colors ${
          isActive ? "bg-white/15 text-white" : "text-slate-200 hover:bg-white/10"
        } ${collapsed ? "justify-center" : ""}`}
    >
      <Icon name={item.icon} />
      <span className={collapsed ? "sr-only" : ""}>{item.label}</span>
    </NavLink>
  );
}

export default function Sidebar({ collapsed, onToggle, mobileOpen, onClose }) {
  const { user } = useAuth();
  const match = useMatch({ path: "/projects/:pid", end: false });
  const pid = match?.params?.pid && /^\d+$/.test(match.params.pid) ? Number(match.params.pid) : null;
  const { data: project } = useProject(pid);

  const body = (
    <nav aria-label="Main" className="flex h-full flex-col gap-1 overflow-y-auto bg-primary-dark p-3 text-white">
      <div className={`mb-3 flex items-center gap-2 px-2 py-2 ${collapsed ? "justify-center" : ""}`}>
        <span aria-hidden="true" className="grid h-8 w-8 place-items-center rounded-md bg-accent font-bold">C</span>
        <span className={`text-[15px] font-semibold ${collapsed ? "sr-only" : ""}`}>Construction Reporting</span>
      </div>
      {mainNav(user).map((i) => <Item key={i.to} item={i} collapsed={collapsed} onNavigate={onClose} />)}
      {pid && (
        <>
          <p className={`mt-4 truncate px-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400 ${collapsed ? "sr-only" : ""}`}>{project?.name || "Project"}</p>
          {projectNav(pid, user).map((i) => <Item key={i.to} item={i} collapsed={collapsed} onNavigate={onClose} />)}
          {projectAdminNav(pid, user).length > 0 && (
            <>
              <p className={`mt-3 px-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400 ${collapsed ? "sr-only" : ""}`}>Project setup</p>
              {projectAdminNav(pid, user).map((i) => <Item key={i.to} item={i} collapsed={collapsed} onNavigate={onClose} />)}
            </>
          )}
        </>
      )}
      {adminNav(user).length > 0 && (
        <>
          <p className={`mt-4 px-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400 ${collapsed ? "sr-only" : ""}`}>Administration</p>
          {adminNav(user).map((i) => <Item key={i.to} item={i} collapsed={collapsed} onNavigate={onClose} />)}
        </>
      )}
      <div className="mt-4">{accountNav().map((i) => <Item key={i.to} item={i} collapsed={collapsed} onNavigate={onClose} />)}</div>
      <button type="button" onClick={onToggle} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="mt-auto hidden items-center justify-center gap-2 rounded-md px-3 py-2 text-[13px] text-slate-300 hover:bg-white/10 lg:flex">
        <Icon name={collapsed ? "chevronRight" : "chevronLeft"} size={18} />
        <span className={collapsed ? "sr-only" : ""}>Collapse</span>
      </button>
    </nav>
  );

  return (
    <>
      <aside className={`sticky top-0 hidden h-screen shrink-0 lg:block ${collapsed ? "w-[68px]" : "w-60"}`}>{body}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-primary-dark/50" onClick={onClose} />
          <aside className="relative h-full w-64 shadow-xl">{body}</aside>
        </div>
      )}
    </>
  );
}
