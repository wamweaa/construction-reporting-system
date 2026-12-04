import { useState } from "react";
import { useParams } from "react-router-dom";
import RegisterPage from "../components/registers/RegisterPage.jsx";

const TABS = [["quality-inspections", "Inspections"], ["quality-defects", "Defects"]];

export default function QualityPage() {
  const pid = Number(useParams().pid);
  const [tab, setTab] = useState(TABS[0][0]);
  return (
    <div className="space-y-4">
      <header><h1>Quality</h1><p className="mt-1 text-[14px] text-muted">Inspections, defects and their corrective actions.</p></header>
      <div role="tablist" aria-label="Quality registers" className="flex gap-1 border-b border-line">
        {TABS.map(([key, name]) => (
          <button key={key} role="tab" type="button" aria-selected={tab === key} onClick={() => setTab(key)}
                  className={`min-h-[44px] border-b-2 px-4 py-2 text-[14px] font-semibold ${tab === key ? "border-primary text-ink" : "border-transparent text-muted hover:text-ink"}`}>{name}</button>
        ))}
      </div>
      <div role="tabpanel" aria-label={tab}><RegisterPage key={tab} pid={pid} configKey={tab} embedded /></div>
    </div>
  );
}
