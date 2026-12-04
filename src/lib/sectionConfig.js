// Project section configuration (admin): editor structure, PDF layout, and the live editor preview.
const STEP = 10;

export const configured = (sections) => sections.filter((s) => s.source === "configured");

export function moveConfigured(sections, key, dir) {
  const conf = [...configured(sections)].sort((a, b) => a.order - b.order || a.key.localeCompare(b.key));
  const i = conf.findIndex((s) => s.key === key), j = i + dir;
  if (i < 0 || j < 0 || j >= conf.length) return sections;
  [conf[i], conf[j]] = [conf[j], conf[i]];
  const orders = new Map(conf.map((s, idx) => [s.key, 100 + idx * STEP]));   // renumber after builtin sections
  return sections.map((s) => (orders.has(s.key) ? { ...s, order: orders.get(s.key) } : s));
}

export function updateSection(sections, key, patch) {
  return sections.map((s) => (s.key === key ? { ...s, ...patch } : s));
}

// What the daily editor will offer, before saving.
export function buildPreview(sections) {
  return [...sections]
    .filter((s) => s.source === "builtin" || (s.enabled && !s.covered_by_builtin && ["daily", "both"].includes(s.appear_on || "daily")))
    .sort((a, b) => a.order - b.order || a.key.localeCompare(b.key))
    .map((s) => ({ key: s.key, title: s.title, source: s.source, required: !!s.required }));
}

export function effectivePdfOrder(sections, pdfOrder = []) {
  const all = [...sections].sort((a, b) => a.order - b.order || a.key.localeCompare(b.key)).map((s) => s.key);
  const known = pdfOrder.filter((k) => all.includes(k));
  return [...known, ...all.filter((k) => !known.includes(k))];
}

export function movePdfKey(order, key, dir) {
  const i = order.indexOf(key), j = i + dir;
  if (i < 0 || j < 0 || j >= order.length) return order;
  const next = [...order];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export function toSavePayload(sections, hiddenKeys, pdfOrder) {
  return {
    sections: configured(sections).map((s) => ({
      key: s.key, enabled: !!s.enabled, required: !!s.required, order_index: s.order,
      // only sent when the admin actually renamed it, so later template renames still flow through
      ...(s.title !== s.origTitle ? { display_name: s.title && s.title.trim() ? s.title.trim() : null } : {}),
    })),
    pdf: { hidden_keys: [...hiddenKeys].sort(), section_order: pdfOrder },
  };
}
