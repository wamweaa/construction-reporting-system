export default function EmptyState({ title, body, action }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-2 rounded-lg border border-dashed border-line bg-white px-6 py-10 text-center">
      <h3>{title}</h3>
      {body && <p className="text-[14px] text-muted">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
