// Display helpers. Dates are ISO strings (YYYY-MM-DD) from the API; they are formatted in UTC so a
// reporting date never shifts by a day because of the viewer's timezone.
export const STATUS_META = {
  draft: { label: "Draft", tone: "neutral" },
  submitted: { label: "Submitted", tone: "info" },
  reviewed: { label: "Under review", tone: "info" },
  corrections_required: { label: "Corrections required", tone: "warning" },
  resubmitted: { label: "Resubmitted", tone: "info" },
  approved: { label: "Approved", tone: "success" },
};

export const DAY_STATE_META = {
  working: { label: "Working day", tone: "neutral" },
  no_work: { label: "No work", tone: "neutral" },
  not_submitted: { label: "Not submitted", tone: "danger" },
};

export const NO_WORK_REASONS = {
  no_work_performed: "No work performed",
  public_holiday: "Public holiday",
  weekend: "Weekend",
  site_closed: "Site closed",
  weather: "Weather",
  other: "Other",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function parseISO(iso) {
  if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null;
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatDate(iso) {
  const d = parseISO(iso);
  return d ? `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}` : "-";
}

export function formatShort(iso) {
  const d = parseISO(iso);
  return d ? `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}` : "-";
}

export function weekdayShort(iso) {
  const d = parseISO(iso);
  return d ? DAYS[d.getUTCDay()] : "";
}

export function addDays(iso, n) {
  const d = parseISO(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function todayISO(now = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`; // the user's local date
}

export function formatNumber(n, digits = 2) {
  if (n === null || n === undefined || n === "") return "-";
  const num = Number(n);
  if (Number.isNaN(num)) return String(n);
  return num.toLocaleString("en-GB", { maximumFractionDigits: digits });
}

export function humanize(s) {
  return String(s ?? "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
}

export function formatDateTime(iso) {
  if (!iso) return "-";
  const d = new Date(iso.endsWith("Z") ? iso : iso + "Z");
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function formatBytes(n) {
  if (!Number.isFinite(n) || n < 0) return "-";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}
