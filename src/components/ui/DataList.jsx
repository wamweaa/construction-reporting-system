// A table on wide screens and stacked cards on phones (not a squeezed table). Columns: {key,label,render?,primary?}.
export default function DataList({ columns, rows, rowKey = "id", actions, caption, empty }) {
  if (!rows.length) return empty || null;
  const cell = (c, r) => (c.render ? c.render(r) : r[c.key] ?? "-");
  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-line bg-white shadow-card md:block">
        <table className="min-w-full text-left text-[14px]">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead className="bg-canvas text-[12px] uppercase tracking-wide text-muted">
            <tr>{columns.map((c) => <th key={c.key} scope="col" className="whitespace-nowrap px-4 py-2.5 font-semibold">{c.label}</th>)}{actions && <th scope="col" className="px-4 py-2.5"><span className="sr-only">Actions</span></th>}</tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r[rowKey]} className="align-top hover:bg-canvas/60">
                {columns.map((c) => <td key={c.key} className={`px-4 py-3 ${c.primary ? "font-medium" : ""}`}>{cell(c, r)}</td>)}
                {actions && <td className="whitespace-nowrap px-4 py-3 text-right">{actions(r)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="space-y-3 md:hidden">
        {rows.map((r) => (
          <li key={r[rowKey]} className="rounded-lg border border-line bg-white p-4 shadow-card">
            {columns.map((c) => (
              <div key={c.key} className={c.primary ? "mb-2 text-[15px] font-semibold" : "flex justify-between gap-3 py-0.5 text-[13px]"}>
                {!c.primary && <span className="text-muted">{c.label}</span>}
                <span className={c.primary ? "" : "text-right"}>{cell(c, r)}</span>
              </div>
            ))}
            {actions && <div className="mt-3 flex flex-wrap justify-end gap-2">{actions(r)}</div>}
          </li>
        ))}
      </ul>
    </>
  );
}
