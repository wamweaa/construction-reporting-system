import Card, { CardBody, CardHeader } from "../ui/Card.jsx";
import Icon from "../ui/Icon.jsx";

// Blocking errors are visibly different from warnings (icon + wording + order), and each links to its place.
export default function ValidationPanel({ blocking = [], warnings = [], serverMessages = [], onJump, title = "Checks" }) {
  const clean = !blocking.length && !warnings.length && !serverMessages.length;
  const jump = (item) => (onJump && (item.sectionKey || item.date || item.reportId) ? (
    <button type="button" onClick={() => onJump(item)} className="ml-2 text-[12px] font-semibold text-info underline">Go to</button>
  ) : null);
  return (
    <Card aria-label={title}>
      <CardHeader title={title} />
      <CardBody className="space-y-3">
        {clean && <p className="flex items-center gap-2 text-[14px] text-success"><Icon name="check" size={16} />No problems found.</p>}
        {(blocking.length > 0 || serverMessages.length > 0) && (
          <div>
            <h4 className="flex items-center gap-1 text-[13px] font-semibold text-danger"><Icon name="alert" size={15} />Must fix ({blocking.length + serverMessages.length})</h4>
            <ul className="mt-1 space-y-1 text-[13px]" role="list">
              {serverMessages.map((m, i) => <li key={`s${i}`}>{m}</li>)}
              {blocking.map((b, i) => <li key={`b${i}`}>{b.message}{jump(b)}</li>)}
            </ul>
          </div>
        )}
        {warnings.length > 0 && (
          <div>
            <h4 className="flex items-center gap-1 text-[13px] font-semibold text-amber-800"><Icon name="alert" size={15} />Worth checking ({warnings.length})</h4>
            <ul className="mt-1 space-y-1 text-[13px]" role="list">
              {warnings.map((w, i) => <li key={i}>{w.message}{jump(w)}</li>)}
            </ul>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
