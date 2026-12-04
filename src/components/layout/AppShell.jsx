import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar.jsx";
import Header from "./Header.jsx";
import Icon from "../ui/Icon.jsx";
import { useOnlineStatus } from "../../hooks/useOnlineStatus.js";

const KEY = "crs.sidebar.collapsed";

export default function AppShell() {
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } });
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();
  const online = useOnlineStatus();
  useEffect(() => { setMobileOpen(false); }, [pathname]);
  const toggle = () => setCollapsed((c) => { try { localStorage.setItem(KEY, c ? "0" : "1"); } catch { /* ignore */ } return !c; });
  return (
    <div className="flex min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
      <Sidebar collapsed={collapsed} onToggle={toggle} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header onMenu={() => setMobileOpen(true)} />
        {!online && (
          <p role="status" className="flex items-center gap-2 bg-amber-100 px-4 py-2 text-[13px] font-medium text-amber-900">
            <Icon name="wifiOff" size={16} />You are offline. Reports you are editing are kept on this device and will save when you reconnect. Submitting and approving need a connection.
          </p>
        )}
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1400px] flex-1 p-3 sm:p-6"><Outlet /></main>
      </div>
    </div>
  );
}
