// Small dependency-free SVG line chart (actual vs planned). Charts only where they help understanding.
const W = 560, H = 220, PAD = { l: 36, r: 12, t: 12, b: 28 };

export default function LineChart({ points, series, label }) {
  const usable = points.filter((p) => series.some((s) => p[s.key] !== null && p[s.key] !== undefined));
  if (usable.length < 2) return <p className="text-[13px] text-muted">Not enough approved reports yet to draw a trend.</p>;
  const x = (i) => PAD.l + (i / (points.length - 1)) * (W - PAD.l - PAD.r);
  const y = (v) => PAD.t + (1 - Math.max(0, Math.min(100, v)) / 100) * (H - PAD.t - PAD.b);
  const path = (key) => points.map((p, i) => (p[key] === null || p[key] === undefined ? null : `${i && points[i - 1][key] !== null ? "L" : "M"}${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`)).filter(Boolean).join(" ");
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="w-full">
        {[0, 25, 50, 75, 100].map((t) => (<g key={t}><line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="#D9E2EC" /><text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" fontSize="10" fill="#627D98">{t}%</text></g>))}
        {series.map((s) => <path key={s.key} d={path(s.key)} fill="none" stroke={s.color} strokeWidth="2.5" strokeDasharray={s.dashed ? "6 4" : undefined} />)}
        {[0, points.length - 1].map((i) => <text key={i} x={x(i)} y={H - 8} textAnchor={i ? "end" : "start"} fontSize="10" fill="#627D98">{points[i].date}</text>)}
      </svg>
      <figcaption className="mt-1 flex flex-wrap gap-4 text-[12px] text-muted">
        {series.map((s) => <span key={s.key} className="inline-flex items-center gap-1"><span aria-hidden="true" className="inline-block h-0.5 w-5" style={{ background: s.color }} />{s.label}</span>)}
      </figcaption>
    </figure>
  );
}
