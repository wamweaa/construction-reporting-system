import Card, { CardBody, CardHeader } from "../ui/Card.jsx";
import { formatNumber } from "../../lib/format.js";
import { hasData, isSummary, isTable } from "../../lib/sections.js";

const show = (v) => (v === null || v === undefined || v === "" ? "-" : typeof v === "boolean" ? (v ? "Yes" : "No") : Array.isArray(v) ? v.join(", ") : typeof v === "number" ? formatNumber(v) : String(v));

function Pairs({ pairs }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
      {pairs.map(([k, v]) => (<div key={k}><dt className="text-[12px] font-semibold uppercase tracking-wide text-muted">{k}</dt><dd className="text-[14px]">{show(v)}</dd></div>))}
    </dl>
  );
}

export default function ReadOnlySection({ section }) {
  const v = section.existing_values;
  if (!isSummary(section) && !hasData(section, v)) return null;
  let body;
  if (isSummary(section)) {
    body = <Pairs pairs={[["Title", v.report_title], ["Summary", v.executive_summary]]} />;
  } else if (isTable(section)) {
    const cols = (section.fields || []).filter((f) => f.key !== "progress_item_id");
    body = (
      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-[13px]">
          <thead><tr>{cols.map((c) => <th key={c.key} scope="col" className="whitespace-nowrap border-b border-line px-2 py-2 font-semibold text-muted">{c.label}</th>)}</tr></thead>
          <tbody>
            {v.map((r, i) => (<tr key={r.id ?? i} className="odd:bg-canvas/60">{cols.map((c) => <td key={c.key} className="px-2 py-2 align-top">{show(r[c.key])}</td>)}</tr>))}
          </tbody>
        </table>
      </div>
    );
  } else if (section.source === "builtin") {
    const row = v[0] || {};
    body = <Pairs pairs={(section.fields || []).filter((f) => row[f.key] !== null && row[f.key] !== undefined).map((f) => [f.label, row[f.key]])} />;
  } else {
    body = <Pairs pairs={(section.fields || []).filter((f) => v[f.key] !== undefined).map((f) => [f.label, v[f.key]])} />;
  }
  return (
    <Card aria-label={section.title}><CardHeader title={section.title} /><CardBody>{body}</CardBody></Card>
  );
}
