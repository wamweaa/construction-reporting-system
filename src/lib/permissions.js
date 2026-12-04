export function can(user, key) {
  if (!user) return false;
  if (user.roles && user.roles.includes("admin")) return true;
  return !!(user.permissions && user.permissions.includes(key));
}

export function isStakeholderOnly(user) {
  return !!user && !(user.roles || []).includes("admin") && (user.roles || []).every((r) => r === "stakeholder");
}

// Only destinations the user may open are offered ("menu is role-aware").
export function mainNav(user) {
  const items = [];
  if (can(user, "dashboard.view")) items.push({ to: "/", label: "Dashboard", icon: "home", end: true });
  if (can(user, "project.view")) items.push({ to: "/projects", label: "Projects", icon: "folder", end: true });
  return items;
}

export function projectNav(pid, user) {
  const b = `/projects/${pid}`, items = [];
  if (can(user, "project.view")) items.push({ to: b, label: "Overview & weeks", icon: "calendar", end: true });
  if (can(user, "progress.view")) items.push({ to: `${b}/progress`, label: "Progress", icon: "chart" });
  if (can(user, "project.view")) {
    items.push({ to: `${b}/safety`, label: "Safety", icon: "shield" }, { to: `${b}/quality`, label: "Quality", icon: "badgeCheck" },
      { to: `${b}/issues`, label: "Issues", icon: "alert" }, { to: `${b}/stakeholders`, label: "Stakeholders", icon: "users" },
      { to: `${b}/documents`, label: "Documents", icon: "file" });
  }
  if (can(user, "progress.view")) items.push({ to: `${b}/progress-reports`, label: "Progress reports", icon: "file" });
  if (can(user, "audit.view")) items.push({ to: `${b}/history`, label: "History", icon: "clock" });
  return items;
}

export function projectAdminNav(pid, user) {
  const b = `/projects/${pid}/admin`, items = [];
  if (can(user, "section.admin")) items.push({ to: `${b}/sections`, label: "Sections", icon: "layers" });
  if (can(user, "project.edit")) items.push({ to: `${b}/members`, label: "Members", icon: "users" });
  if (can(user, "section.admin")) items.push({ to: `${b}/permissions`, label: "Section permissions", icon: "lock" });
  if (can(user, "project.edit")) items.push({ to: `${b}/reporting`, label: "Reporting setup", icon: "calendar" }, { to: `${b}/branding`, label: "PDF branding", icon: "file" });
  return items;
}

export function adminNav(user) {
  const items = [];
  if (can(user, "user.manage")) items.push({ to: "/admin/users", label: "Users & roles", icon: "users" });
  if (can(user, "section.admin")) items.push({ to: "/admin/templates", label: "Section templates", icon: "layers" });
  return items;
}

export const accountNav = () => [{ to: "/settings", label: "Settings", icon: "settings" }];

// The workflow endpoint says which actions are available; this only picks labels and tones.
export const ACTION_META = {
  submit: { label: "Submit", tone: "primary", needsReason: false },
  review: { label: "Mark as reviewed", tone: "secondary", needsReason: false },
  return: { label: "Request corrections", tone: "secondary", needsReason: true },
  approve: { label: "Approve", tone: "primary", needsReason: false, confirm: true },
  reopen: { label: "Reopen", tone: "danger", needsReason: true, confirm: true },
};
