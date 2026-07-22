// Lightweight SVG chart primitives. No external dependencies so the bundle
// stays small and we keep control of the look. Each chart reads colors from
// CSS custom properties via `currentColor` so they auto-adapt to light/dark.

// MoodLineChart — daily mood scores (0–20) over time.
// `data` is [{ date: 'YYYY-MM-DD', score: number, count?: number }].
export function MoodLineChart({ data, height = 220 }) {
  const width = 720;
  const pad = { top: 18, right: 18, bottom: 28, left: 32 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  if (!data || data.length === 0) {
    return (
      <div className="chart-empty">No mood data yet — check in once and we'll draw your line.</div>
    );
  }

  const max = 20;
  const min = 0;
  const stepX = data.length > 1 ? innerW / (data.length - 1) : 0;

  const points = data.map((d, i) => {
    const x = pad.left + i * stepX;
    const y = pad.top + innerH - ((d.score - min) / (max - min)) * innerH;
    return { x, y, score: d.score, date: d.date };
  });

  const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

  // Y-axis ticks at 0/10/20.
  const yTicks = [0, 5, 10, 15, 20];

  // X-axis labels: show first / middle / last so long series stay readable.
  const xLabels = (() => {
    if (points.length <= 4) return points.map((p, i) => ({ ...p, idx: i }));
    const last = points.length - 1;
    const mid = Math.floor(last / 2);
    return [points[0], points[mid], points[last]].map((p, i) => ({ ...p, idx: [0, mid, last][i] }));
  })();

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} role="img" aria-label="Mood over time">
      {/* Y grid */}
      {yTicks.map(t => {
        const y = pad.top + innerH - ((t - min) / (max - min)) * innerH;
        return (
          <g key={t}>
            <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} stroke="var(--glass-border)" strokeDasharray="2 4" />
            <text x={pad.left - 6} y={y + 3} fontSize="10" textAnchor="end" fill="var(--text-muted)">{t}</text>
          </g>
        );
      })}
      {/* Line */}
      <path d={pathD} fill="none" stroke="var(--primary-500)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Points */}
      {points.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="4" fill="var(--primary-500)">
          <title>{`${p.date} — ${p.score}/20`}</title>
        </circle>
      ))}
      {/* X labels */}
      {xLabels.map((p, i) => (
        <text key={i} x={p.x} y={height - 8} fontSize="10" textAnchor="middle" fill="var(--text-muted)">
          {p.date.slice(5)}
        </text>
      ))}
    </svg>
  );
}

// Donut — completion ratio. `value` and `total` are numbers.
export function Donut({ value, total, size = 140, label }) {
  const stroke = 14;
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const ratio = total > 0 ? Math.max(0, Math.min(1, value / total)) : 0;
  const circumference = 2 * Math.PI * r;
  const dash = circumference * ratio;
  const pct = Math.round(ratio * 100);

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${pct}% complete`}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--glass-border)" strokeWidth={stroke} />
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke="var(--accent-400)"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={`${dash} ${circumference}`}
        transform={`rotate(-90 ${cx} ${cy})`}
      />
      <text x={cx} y={cy - 2} textAnchor="middle" dominantBaseline="middle" fontSize="22" fontWeight="800" fill="var(--text-primary)">
        {pct}%
      </text>
      <text x={cx} y={cy + 18} textAnchor="middle" dominantBaseline="middle" fontSize="11" fill="var(--text-muted)">
        {label || `${value} / ${total}`}
      </text>
    </svg>
  );
}

// BarRow — single horizontal bar with label + value. `max` normalises the width.
export function BarRow({ label, value, max = 100, color = 'var(--primary-gradient)' }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="bar-row">
      <div className="bar-row__label">
        <span>{label}</span>
        <span className="bar-row__value">{value}</span>
      </div>
      <div className="bar-row__track">
        <div className="bar-row__fill" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

// Heatmap — last N days, coloured by lowest daily check-in score (lower=worse).
export function Heatmap({ days, size = 14, gap = 4 }) {
  if (!days || days.length === 0) {
    return <div className="chart-empty">No check-in data yet — answer today's check-in to seed the grid.</div>;
  }
  const palette = [
    'var(--accent-400)',   // 0 — most attention needed
    'var(--accent-300)',
    'var(--primary-300)',
    'var(--primary-400)',
    'var(--primary-500)'    // 4 — strongest
  ];
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${days.length}, ${size}px)`, gap }}>
      {days.map((d, i) => (
        <div
          key={i}
          title={`${d.date}${d.value !== null ? ` — ${d.value}/4` : ''}`}
          style={{
            width: size,
            height: size,
            borderRadius: '3px',
            background: d.value === null ? 'var(--glass-border)' : palette[Math.max(0, Math.min(4, d.value))],
            opacity: d.value === null ? 0.5 : 1
          }}
        />
      ))}
    </div>
  );
}