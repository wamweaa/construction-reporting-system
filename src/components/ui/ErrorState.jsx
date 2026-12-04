import Button from "./Button.jsx";
import { normalizeError } from "../../lib/errors.js";

// Useful, never raw: network / permission / validation / session wording comes from normalizeError.
export default function ErrorState({ error, onRetry, title = "We could not load this" }) {
  const e = normalizeError(error);
  const retryable = e.network || e.status >= 500 || e.status === 0 || e.status === 429;
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-6 py-8 text-center">
      <h3 className="text-danger">{title}</h3>
      <p className="text-[14px] text-ink">{e.message}</p>
      {onRetry && retryable && <Button variant="secondary" onClick={onRetry} className="mt-2">Try again</Button>}
    </div>
  );
}
