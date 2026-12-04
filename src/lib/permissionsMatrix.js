// Section permissions as a role x section grid instead of dozens of switches.
// A cell with no stored rule means "default": allowed by the role's normal permissions.
export const ROLES = [["site_team", "Site team"], ["manager", "Manager"], ["stakeholder", "Stakeholder"]];
export const LEVELS = [["default", "Default"], ["edit", "Can edit"], ["view", "View only"], ["none", "No access"]];

export function ruleToLevel(rule) {
  if (!rule) return "default";
  if (rule.can_edit) return "edit";
  return rule.can_view ? "view" : "none";
}

export function levelToRule(level) {
  if (level === "edit") return { can_view: true, can_edit: true };
  if (level === "view") return { can_view: true, can_edit: false };
  if (level === "none") return { can_view: false, can_edit: false };
  return null;
}

export function rulesToMatrix(rules) {
  const m = {};
  for (const r of rules) (m[r.section_key] ||= {})[r.role_name] = ruleToLevel(r);
  return m;
}

export function cellLevel(matrix, section, role) {
  return matrix[section]?.[role] || "default";
}

export function setCell(matrix, section, role, level) {
  const next = { ...matrix, [section]: { ...(matrix[section] || {}) } };
  if (level === "default") delete next[section][role]; else next[section][role] = level;
  if (!Object.keys(next[section]).length) delete next[section];
  return next;
}

export function matrixToRules(matrix) {
  const out = [];
  for (const [section, roles] of Object.entries(matrix)) {
    for (const [role, level] of Object.entries(roles)) {
      const r = levelToRule(level);
      if (r) out.push({ role_name: role, section_key: section, ...r });
    }
  }
  return out.sort((a, b) => a.section_key.localeCompare(b.section_key) || a.role_name.localeCompare(b.role_name));
}
