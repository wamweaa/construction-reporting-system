import Card from "../ui/Card.jsx";
import Button, { ButtonLink } from "../ui/Button.jsx";
import Icon from "../ui/Icon.jsx";
import Badge, { DayStateBadge, StatusBadge } from "../ui/Badge.jsx";
import { ProgressBar } from "../ui/Field.jsx";
import { formatDateTime } from "../../lib/format.js";

const EDITABLE = new Set(["draft", "corrections_required"]);

function Chip({ ok, label }) {
  return (
    <span className={`inline-flex items-center gap-1 text-[12px] ${ok ? "text-success" : "text-muted"}`}>
      <Icon name={ok ? "check" : "plus"} size={12} />{label}{ok ? "" : " - not yet"}
    </span>
  );
}

// One reporting day. Missing / no-work / approved are visually and textually distinct.
export default function DailyCard({ card, onCreate, creating, allowCreate = true }) {
  const { state } = card;
  const style = state === "approved" ? "border-green-300 bg-green-50/40" : state === "missing" ? "border-dashed border-red-300" : state === "no_work" ? "bg-slate-50" : "";
  return (
    <li>
      <Card as="div" className={`flex h-full flex-col gap-3 p-4 ${style}`} aria-label={`${card.label}: ${state.replace(/_/g, " ")}`}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-[16px]">{card.label}{card.isToday && <span className="ml-2 rounded bg-accent px-1.5 py-0.5 align-middle text-[11px] font-semibold text-white">Today</span>}</h3>
          </div>
          {card.reportId ? <StatusBadge status={card.status} /> : <Badge tone="danger">Not submitted</Badge>}
        </div>

        {state === "missing" && <p className="text-[13px] text-muted">{card.isFuture ? "This day has not happened yet." : "No report has been created for this day."}</p>}
        {state === "no_work" && <div><DayStateBadge state="no_work" reason={card.noWorkReason} /></div>}
        {card.reportId && state !== "no_work" && (
          <>
            <ProgressBar percent={card.completion} label={`${card.label} completion`} />
            <div className="flex flex-wrap gap-x-4 gap-y-1"><Chip ok={card.hasActivities} label="Activities" /><Chip ok={card.hasManpower} label="Manpower" /></div>
          </>
        )}
        {state === "approved" && <p className="flex items-center gap-1 text-[12px] font-semibold text-success"><Icon name="lock" size={13} />Approved - locked</p>}
        {card.updatedAt && <p className="text-[12px] text-muted">Updated {formatDateTime(card.updatedAt)}</p>}

        <div className="mt-auto pt-1">
          {state === "missing" ? (
            allowCreate && (
              <Button variant={card.canCreate ? "primary" : "secondary"} disabled={!card.canCreate} loading={creating} onClick={() => onCreate(card.date)} className="w-full">
                Create report
              </Button>
            )
          ) : (
            <ButtonLink to={EDITABLE.has(card.status) ? `/reports/${card.reportId}/edit` : `/reports/${card.reportId}`}
                        variant={EDITABLE.has(card.status) ? "primary" : "secondary"} className="w-full"
                        aria-label={`${EDITABLE.has(card.status) ? "Open" : "View"} report for ${card.label}`}>
              {EDITABLE.has(card.status) ? (card.status === "corrections_required" ? "Fix corrections" : "Open report") : "View report"}
            </ButtonLink>
          )}
        </div>
      </Card>
    </li>
  );
}
