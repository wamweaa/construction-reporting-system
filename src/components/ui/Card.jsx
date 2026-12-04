export default function Card({ as: Tag = "section", className = "", children, ...rest }) {
  return <Tag className={`rounded-lg border border-line bg-white shadow-card ${className}`} {...rest}>{children}</Tag>;
}

export function CardHeader({ title, subtitle, actions, id }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
      <div className="min-w-0">
        <h3 id={id} className="truncate">{title}</h3>
        {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function CardBody({ className = "", children }) {
  return <div className={`px-4 py-4 sm:px-5 ${className}`}>{children}</div>;
}
