import { Link } from "react-router-dom";

export default function PageHeader({ title, subtitle, crumbs = [], actions, children }) {
  return (
    <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        {crumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
            {crumbs.map((c, i) => (<span key={c.to || c.label}>{i > 0 && " / "}{c.to ? <Link to={c.to} className="hover:underline">{c.label}</Link> : c.label}</span>))}
          </nav>
        )}
        <h1 className="mt-1">{title}</h1>
        {subtitle && <p className="mt-1 text-[14px] text-muted">{subtitle}</p>}
        {children}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
