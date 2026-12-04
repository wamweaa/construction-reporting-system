import Icon from "../ui/Icon.jsx";

// Icon + text, never colour alone.
export default function SectionCompletionIndicator({ status }) {
  if (!status) return null;
  if (status.state === "complete") return <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-success"><Icon name="check" size={14} />Complete</span>;
  if (status.state === "partial") {
    return <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-amber-800"><Icon name="alert" size={14} />Incomplete{status.missing?.length ? `: ${status.missing.join(", ")}` : ""}</span>;
  }
  return <span className="text-[12px] text-muted">Not started{status.missing?.length ? ` - ${status.missing[0].toLowerCase()}` : ""}</span>;
}
