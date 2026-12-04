import { useState } from "react";
import toast from "react-hot-toast";
import Button from "../ui/Button.jsx";
import Icon from "../ui/Icon.jsx";
import { pdf } from "../../api/endpoints.js";
import { usePdfVersions } from "../../api/hooks.js";
import { previewBlob, saveBlob } from "../../lib/download.js";
import { userMessage } from "../../lib/errors.js";

export default function PdfActions({ report, canPresentation }) {
  const [busy, setBusy] = useState(null);
  const approved = report.status === "approved";
  const { data: versions } = usePdfVersions(report.id, approved);
  const name = report.report_number || `report-${report.id}`;

  const run = (key, fn) => async () => {
    setBusy(key);
    try { await fn(); } catch (e) { toast.error(userMessage(e)); } finally { setBusy(null); }
  };

  return (
    <div className="space-y-3">
      <p className="text-[13px] text-muted">
        {approved ? "This report is approved: the PDF below is the frozen approved version." : "Generated from the saved report. It is frozen when the report is approved."}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" loading={busy === "dl"} onClick={run("dl", async () => saveBlob(await pdf.report(report.id), `${name}.pdf`))}>
          <Icon name="download" size={16} />{report.report_type === "weekly" ? "Detailed weekly PDF" : "Download PDF"}
        </Button>
        <Button variant="secondary" loading={busy === "pv"} onClick={run("pv", () => previewBlob(() => pdf.preview(report.id), `${name}.pdf`))}>Preview</Button>
        {canPresentation && (
          <Button variant="secondary" loading={busy === "pp"} onClick={run("pp", async () => saveBlob(await pdf.presentation(report.id), `presentation-${name}.pdf`))}>
            Presentation PDF
          </Button>
        )}
      </div>
      {approved && versions?.length > 0 && (
        <div>
          <label htmlFor="pdf-version" className="label">Approved versions</label>
          <select id="pdf-version" className="input max-w-xs" value="" onChange={(e) => e.target.value && run("v", async () => saveBlob(await pdf.version(report.id, e.target.value), `${name}-v${e.target.value}.pdf`))()}>
            <option value="">Download a version...</option>
            {versions.map((v) => <option key={v.version} value={v.version}>Version {v.version}{v.is_current ? " (current)" : " (superseded)"}</option>)}
          </select>
        </div>
      )}
    </div>
  );
}
