import { Link } from "react-router-dom";
import Spinner from "./Spinner.jsx";

const VARIANTS = {
  primary: "bg-primary text-white hover:bg-primary-dark disabled:bg-primary/50",
  accent: "bg-accent text-white hover:brightness-95 disabled:opacity-50",
  secondary: "bg-white text-ink border border-line hover:bg-canvas disabled:text-muted",
  danger: "bg-danger text-white hover:brightness-95 disabled:opacity-50",
  tertiary: "bg-transparent text-secondary hover:bg-canvas hover:text-ink disabled:text-muted",
};

export default function Button({ variant = "primary", loading = false, disabled = false, type = "button", className = "", children, ...rest }) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md px-4 py-2 text-[14px] font-semibold transition-colors sm:min-h-[40px] disabled:cursor-not-allowed ${VARIANTS[variant]} ${className}`}
      {...rest}
    >
      {loading && <Spinner size={16} />}
      {children}
    </button>
  );
}

const BASE = "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md px-4 py-2 text-[14px] font-semibold transition-colors sm:min-h-[40px]";

export function ButtonLink({ to, variant = "primary", className = "", children, ...rest }) {
  return <Link to={to} className={`${BASE} ${VARIANTS[variant]} ${className}`} {...rest}>{children}</Link>;
}
