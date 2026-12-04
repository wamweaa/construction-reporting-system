import { addDays, formatShort, weekdayShort } from "./format.js";

// Visual state of one reporting day. A day with no report row is "missing" (never "no work").
export function cardState(day) {
  if (!day.report_id) return "missing";
  if (day.status === "approved") return "approved";
  if (day.day_state === "no_work") return "no_work";
  return day.status || "draft";
}

// Core-section completion from the coverage row: summary + activities + manpower (working day),
// or 100% once a no-work day exists (it always has a reason; the server enforces that).
export function dayCompletion(d) {
  if (!d.report_id) return 0;
  if (d.day_state === "no_work") return 100;
  return Math.round(((1 + (d.has_activities ? 1 : 0) + (d.has_manpower ? 1 : 0)) / 3) * 100);
}

export function buildDayCards(coverage, today) {
  return (coverage?.days || []).map((d) => {
    const future = !!today && d.date > today;
    return {
      date: d.date,
      weekday: weekdayShort(d.date),
      label: formatShort(d.date),
      reportId: d.report_id,
      status: d.status,
      dayState: d.day_state,
      noWorkReason: d.no_work_reason,
      updatedAt: d.updated_at || null,
      hasActivities: !!d.has_activities,
      hasManpower: !!d.has_manpower,
      completion: dayCompletion(d),
      expected: d.expected,
      state: cardState(d),
      isToday: d.date === today,
      isFuture: future,
      // creating a report for a day that has not happened yet is almost always a mistake
      canCreate: !d.report_id && !future,
    };
  });
}

export function weekSummary(coverage, cards = []) {
  const c = coverage || {};
  const reported = (c.working_count || 0) + (c.no_work_count || 0);
  return {
    expected: c.expected_count || 0,
    reported,
    working: c.working_count || 0,
    noWork: c.no_work_count || 0,
    missing: c.missing_count || 0,
    approved: cards.filter((x) => x.state === "approved").length,
    text: `${reported} of ${c.expected_count || 0} days reported`,
  };
}

// Overall state for the weekly header badge.
export function overallWeekState(summary, cards) {
  const open = cards.filter((c) => c.reportId && c.state !== "approved");
  if (cards.every((c) => !c.reportId)) return "not_started";
  if (summary.expected > 0 && summary.missing === 0 && open.length === 0) return "complete";
  return "in_progress";
}

export function weekRange(weekly) {
  return weekly ? `${formatShort(weekly.week_start)} - ${formatShort(weekly.week_end)}` : "";
}

export function adjacentWeekStart(weekly, direction) {
  return addDays(weekly.week_start, direction * 7);
}
