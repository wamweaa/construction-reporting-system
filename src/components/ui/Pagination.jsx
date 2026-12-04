import Button from "./Button.jsx";

export default function Pagination({ total, limit, offset, onChange }) {
  if (total <= limit) return null;
  const page = Math.floor(offset / limit) + 1, pages = Math.ceil(total / limit);
  return (
    <nav aria-label="Pagination" className="mt-3 flex items-center justify-between gap-3 text-[13px] text-muted">
      <span>Page {page} of {pages} ({total} items)</span>
      <span className="flex gap-2">
        <Button variant="secondary" disabled={offset === 0} onClick={() => onChange(Math.max(0, offset - limit))}>Previous</Button>
        <Button variant="secondary" disabled={offset + limit >= total} onClick={() => onChange(offset + limit)}>Next</Button>
      </span>
    </nav>
  );
}
