import { DAY_STATE_META, NO_WORK_REASONS, STATUS_META } from "../../lib/format.js";

// Colour never carries meaning alone: every badge has a text label (and most a glyph).
const TONES = {
  neutral: "bg-slate-100 text-slate-700 border-slate-200",
  info: "bg-blue-50 text-blue-800 border-blue-200",
  success: "bg-green-50 text-green-800 border-green-200",
  warning: "bg-amber-50 text-amber-900 border-amber-300",
  danger: "bg-red-50 text-red-800 border-red-200",
};
const GLYPH = { success: "\u2713", warning: "!", danger: "\u00D7" };

export default function Badge({ tone = "neutral", children, className = "" }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${TONES[tone]} ${className}`}>
      {GLYPH[tone] && <span aria-hidden="true">{GLYPH[tone]}</span>}
      {children}
    </span>
  );
}

export function StatusBadge({ status }) {
  const m = STATUS_META[status] || { label: status || "-", tone: "neutral" };
  return <Badge tone={m.tone}>{m.label}</Badge>;
}

export function DayStateBadge({ state, reason }) {
  const m = DAY_STATE_META[state] || { label: state, tone: "neutral" };
  return <Badge tone={m.tone}>{m.label}{state === "no_work" && reason ? ` - ${NO_WORK_REASONS[reason] || reason}` : ""}</Badge>;
}
