import { useRef, useState } from "react";
import { Link, useMatch, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import Icon from "../ui/Icon.jsx";
import Spinner from "../ui/Spinner.jsx";
import { useAuth } from "../../auth/AuthContext.jsx";
import { useNotifications, useProject, useSearch } from "../../api/hooks.js";
import { notifications as notifApi } from "../../api/endpoints.js";
import { useDebounced } from "../../hooks/useDebounced.js";
import { useOutsideClick } from "../../hooks/useOutsideClick.js";
import { formatDateTime } from "../../lib/format.js";

function GlobalSearch() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const term = useDebounced(q, 250);
  const { data, isFetching } = useSearch(term);
  useOutsideClick(ref, () => setOpen(false), open);
  const results = data?.results || [];
  return (
    <div ref={ref} className="relative w-full max-w-md">
      <label htmlFor="global-search" className="sr-only">Search projects, reports, issues and documents</label>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"><Icon name="search" size={18} /></span>
        <input id="global-search" type="search" value={q} autoComplete="off" placeholder="Search..."
               onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
               className="input pl-9" />
      </div>
      {open && term.trim().length >= 2 && (
        <div role="region" aria-label="Search results" className="absolute left-0 right-0 top-full z-30 mt-1 max-h-80 overflow-y-auto rounded-md border border-line bg-white shadow-lg">
          {isFetching && <p className="flex items-center gap-2 px-3 py-2 text-[13px] text-muted"><Spinner size={14} /> Searching...</p>}
          {!isFetching && results.length === 0 && <p className="px-3 py-3 text-[13px] text-muted">No results for "{term}".</p>}
          <ul>
            {results.map((r) => (
              <li key={`${r.type}-${r.id}`}>
                <Link to={r.url} onClick={() => { setOpen(false); setQ(""); }} className="flex flex-col px-3 py-2 hover:bg-canvas">
                  <span className="text-[14px] font-medium">{r.title}</span>
                  <span className="text-[12px] text-muted">{r.type}{r.subtitle ? ` - ${r.subtitle}` : ""}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Bell() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const nav = useNavigate();
  const qc = useQueryClient();
  const { data } = useNotifications();
  useOutsideClick(ref, () => setOpen(false), open);
  const items = data?.data || [];
  const unread = data?.unread || 0;
  const go = async (n) => {
    setOpen(false);
    if (!n.read) { try { await notifApi.read(n.id); qc.invalidateQueries({ queryKey: ["notifications"] }); } catch { /* non-blocking */ } }
    if (n.report_id) nav(`/reports/${n.report_id}`);
  };
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="true"
              aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
              className="relative grid min-h-[44px] min-w-[44px] place-items-center rounded-md text-ink hover:bg-canvas sm:min-h-[40px] sm:min-w-[40px]">
        <Icon name="bell" />
        {unread > 0 && <span className="absolute right-1 top-1 min-w-[18px] rounded-full bg-danger px-1 text-center text-[11px] font-bold leading-[18px] text-white">{unread > 99 ? "99+" : unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-30 mt-1 w-80 max-w-[92vw] rounded-md border border-line bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-line px-3 py-2">
            <h3 className="text-[14px]">Notifications</h3>
            {unread > 0 && (
              <button type="button" className="text-[12px] font-semibold text-info hover:underline"
                      onClick={async () => { await notifApi.readAll(); qc.invalidateQueries({ queryKey: ["notifications"] }); }}>Mark all read</button>
            )}
          </div>
          {items.length === 0 ? <p className="px-3 py-6 text-center text-[13px] text-muted">You are all caught up.</p> : (
            <ul className="max-h-80 divide-y divide-line overflow-y-auto">
              {items.slice(0, 15).map((n) => (
                <li key={n.id}>
                  <button type="button" onClick={() => go(n)} className={`block w-full px-3 py-2 text-left hover:bg-canvas ${n.read ? "" : "bg-blue-50/60"}`}>
                    <span className="block text-[13px]">{!n.read && <span className="sr-only">Unread: </span>}{n.message}</span>
                    <span className="text-[11px] text-muted">{formatDateTime(n.created_at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useOutsideClick(ref, () => setOpen(false), open);
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="true"
              className="flex min-h-[44px] items-center gap-2 rounded-md px-2 hover:bg-canvas sm:min-h-[40px]">
        <span aria-hidden="true" className="grid h-8 w-8 place-items-center rounded-full bg-primary text-[13px] font-semibold text-white">
          {(user?.name || user?.email || "?").slice(0, 1).toUpperCase()}
        </span>
        <span className="hidden max-w-[10rem] truncate text-[14px] font-medium sm:block">{user?.name || user?.email}</span>
        <Icon name="chevronDown" size={16} />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-30 mt-1 w-64 rounded-md border border-line bg-white p-3 shadow-lg">
          <p className="truncate text-[14px] font-semibold">{user?.name || user?.email}</p>
          <p className="truncate text-[12px] text-muted">{user?.email}</p>
          <p className="mt-1 text-[12px] text-muted">{(user?.roles || []).join(", ").replace(/_/g, " ")}</p>
          <button type="button" onClick={logout} className="mt-3 w-full rounded-md border border-line px-3 py-2 text-[14px] font-medium hover:bg-canvas">Sign out</button>
        </div>
      )}
    </div>
  );
}

export default function Header({ onMenu }) {
  const match = useMatch({ path: "/projects/:pid", end: false });
  const pid = match?.params?.pid && /^\d+$/.test(match.params.pid) ? Number(match.params.pid) : null;
  const { data: project } = useProject(pid);
  return (
    <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-white px-3 py-2 sm:px-6">
      <button type="button" onClick={onMenu} aria-label="Open navigation" className="grid min-h-[44px] min-w-[44px] place-items-center rounded-md hover:bg-canvas lg:hidden">
        <Icon name="menu" />
      </button>
      {project && (
        <Link to={`/projects/${project.id}`} className="hidden max-w-[14rem] truncate text-[14px] font-semibold text-secondary hover:text-ink md:block" title="Current project">
          {project.name}
        </Link>
      )}
      <div className="flex flex-1 justify-center"><GlobalSearch /></div>
      <Bell />
      <UserMenu />
    </header>
  );
}
