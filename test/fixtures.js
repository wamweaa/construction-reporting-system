// Section list shaped exactly like GET /api/reports/:id/editor -> data.sections (backend section_loader).
const f = (key, type, extra = {}) => ({ key, label: extra.label || key.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()), type, required: false, computed: false, ...extra });

function sec(key, title, order, display_type, fields, extra = {}) {
  return {
    key, source: "builtin", title, order, display_type, daily_enabled: true, weekly_enabled: false, aggregation_mode: "none",
    required: false, permission_key: key, renderer: `builtin:${display_type}`, fields, existing_values: key === "summary" ? {} : [],
    week_section_id: null, template_id: null, template_version_id: null, appear_on: "daily", layout: display_type,
    weekly_pdf_slot: null, covered_by_builtin: false, superseded: false, can_view: true, can_edit: true,
    essential: false, custom_order_applied: false, ...extra,
  };
}

export function makeSections(over = {}) {
  const list = [
    sec("summary", "Site & report information", 10, "form", [
      f("report_title", "str"), f("executive_summary", "text"), f("day_state", "dropdown", { required: true }), f("no_work_reason", "dropdown"),
    ], { existing_values: { report_title: null, executive_summary: null, day_state: "working", no_work_reason: null } }),
    sec("activities", "Activities", 20, "table", [
      f("name", "str", { required: true }), f("code", "str"), f("location", "str"), f("contractor", "str"), f("unit", "str"),
      f("planned_qty", "num"), f("completed_qty", "num"), f("notes", "text"), f("progress_item_id", "int"),
    ]),
    sec("manpower", "Manpower", 30, "table", [
      f("contractor", "str"), f("trade", "str", { required: true }), f("headcount", "int"), f("hours_worked", "num"),
      f("man_hours", "num", { computed: true }),
    ]),
    sec("weather", "Weather", 40, "form", [f("morning", "str"), f("afternoon", "str"), f("temp_am", "num"), f("temp_pm", "num"), f("lost_hours", "num"), f("stoppage", "text")]),
    sec("issues", "Delays & issues", 50, "table", [f("description", "text", { required: true }), f("category", "str"), f("severity", "str")]),
    sec("materials", "Materials", 60, "table", [
      f("material", "str", { required: true }), f("unit", "str"), f("opening", "num"), f("received", "num"), f("used", "num"), f("remaining", "num", { computed: true }),
    ]),
    sec("equipment", "Equipment", 70, "table", [f("name", "str", { required: true }), f("quantity", "num"), f("operating_hours", "num")]),
    sec("visitors", "Visitors", 80, "table", [f("name", "str", { required: true }), f("organisation", "str")]),
    {
      ...sec("custom_hse_v2", "HSE (client)", 100, "form", [
        f("toolbox_talk", "text"), f("ppe_ok", "boolean"), f("incidents", "integer"), f("severity", "dropdown", { options: ["low", "medium", "high"] }),
      ], { existing_values: {} }),
      source: "configured", renderer: "configured:form", week_section_id: 12, template_id: 3, template_version_id: 5,
    },
  ];
  return list.map((s) => ({ ...s, ...(over[s.key] || {}) }));
}

export const COVERAGE = {
  days: [
    { date: "2026-11-23", weekday: 0, expected: true, report_id: null, status: null, day_state: "not_submitted", no_work_reason: null },
    { date: "2026-11-24", weekday: 1, expected: true, report_id: 11, status: "approved", day_state: "working", no_work_reason: null },
    { date: "2026-11-25", weekday: 2, expected: true, report_id: 12, status: "draft", day_state: "working", no_work_reason: null },
    { date: "2026-11-26", weekday: 3, expected: true, report_id: 13, status: "submitted", day_state: "no_work", no_work_reason: "weather" },
    { date: "2026-11-27", weekday: 4, expected: true, report_id: null, status: null, day_state: "not_submitted", no_work_reason: null },
  ],
  expected_count: 5, working_count: 2, no_work_count: 1, missing_count: 2,
};
