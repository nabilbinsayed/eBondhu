import { useEffect, useMemo, useRef, useState } from 'react';
import { addDays, startOfWeek, today, fromKey } from '../lib/dates.js';
import { level } from '../lib/stats.js';
import { usePrefs } from '../lib/prefs.jsx';

/** The ledger: one square per day, weeks as columns, like ruled khata pages. */
export function Ledger({ scores, weeks: maxWeeks = 52, onPick }) {
  const { t, n, date, locale, lang } = usePrefs();
  const body = useRef(null);
  const [weeks, setWeeks] = useState(Math.min(18, maxWeeks));
  const [pickedKey, setPickedKey] = useState(null);
  useEffect(() => {
    const el = body.current;
    if (!el) return;
    const fit = () => setWeeks(Math.max(8, Math.min(maxWeeks, Math.floor((el.clientWidth + 4) / 20))));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [maxWeeks]);
  const end = today();
  const start = addDays(startOfWeek(end), -(weeks - 1) * 7);
  const cols = useMemo(() => {
    const out = [];
    for (let w = 0; w < weeks; w++) {
      const days = [];
      for (let d = 0; d < 7; d++) days.push(addDays(start, w * 7 + d));
      out.push(days);
    }
    return out;
  }, [start, weeks]);
  const monthFmt = new Intl.DateTimeFormat(locale, { month: 'short' });
  const dayFmt = new Intl.DateTimeFormat(locale, { weekday: 'narrow' });
  const monthLabels = cols.map((days, i) => {
    const first = days.find((k) => k.endsWith('-01'));
    if (first) return monthFmt.format(fromKey(first));
    return i === 0 ? monthFmt.format(fromKey(days[0])) : '';
  });
  return (
    <div>
      <div className="ledger">
        <div className="ledger-days" aria-hidden>
          {[0, 2, 4].map((i) => <span key={i} style={{ gridRow: i + 1 }}>{dayFmt.format(fromKey(addDays(start, i)))}</span>)}
        </div>
        <div className="ledger-body" ref={body}>
          <div className="ledger-months" aria-hidden>
            {monthLabels.map((m, i) => <span key={i} style={{ whiteSpace: 'nowrap' }}>{m}</span>)}
          </div>
          <div className="ledger-grid" role="grid" aria-label={t('Daily record')}>
            {cols.flat().map((k) => {
              const future = k > end;
              const s = scores.get(k) ?? 0;
              return (
                <div key={k} role="gridcell"
                  className={`ledger-cell${k === end ? ' today' : ''}${k === pickedKey ? ' picked' : ''}${future ? ' future' : ''}`}
                  data-l={future ? undefined : level(s)}
                  title={`${date(k, { weekday: 'short', day: 'numeric', month: 'short' })} · ${n(Math.round(s * 100))}%`}
                  onClick={!future ? () => { setPickedKey(k); onPick?.(k); } : undefined}
                  style={!future ? { cursor: 'pointer' } : undefined} />
              );
            })}
          </div>
        </div>
      </div>
      <div className="ledger-foot">
        <span className="xs muted num ledger-readout">
          {pickedKey ? `${date(pickedKey, { weekday: 'short', day: 'numeric', month: 'short' })} · ${n(Math.round((scores.get(pickedKey) ?? 0) * 100))}%` : ''}
        </span>
        <div className="ledger-legend" style={{ marginTop: 0 }}>
          <span>{t('Less')}</span>
          {[0, 1, 2, 3, 4].map((l) => <div key={l} className="ledger-cell" data-l={l} />)}
          <span>{lang === 'bn' ? 'বেশি' : 'More'}</span>
        </div>
      </div>
    </div>
  );
}

function smooth(pts) {
  if (pts.length < 2) return '';
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[Math.max(0, i - 1)];
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const [x3, y3] = pts[Math.min(pts.length - 1, i + 2)];
    const c1x = x1 + (x2 - x0) / 6, c1y = y1 + (y2 - y0) / 6;
    const c2x = x2 - (x3 - x1) / 6, c2y = y2 - (y3 - y1) / 6;
    d += ` C${c1x},${c1y} ${c2x},${c2y} ${x2},${y2}`;
  }
  return d;
}

/**
 * Line (trend) or bars (comparison) over days.
 * data: [{ key, value, prev? }]
 */
function useWidth(initial = 720) {
  const ref = useRef(null);
  const [w, setW] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => el.clientWidth && setW(el.clientWidth);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

export function DayChart({ data, type = 'line', height = 240, max: fixedMax, format = (v) => v, highlight, label }) {
  const { date } = usePrefs();
  const [box, W] = useWidth();
  const H = height, L = 36, R = 8, T = 12, B = 28;
  const vals = data.flatMap((d) => [d.value, d.prev]).filter((v) => v != null);
  const max = fixedMax ?? Math.max(1, ...vals) * 1.1;
  const x = (i) => L + (data.length === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (data.length - 1));
  const bw = Math.min(28, Math.max(4, ((W - L - R) / data.length) * 0.56));
  const xb = (i) => L + ((i + 0.5) * (W - L - R)) / data.length;
  const y = (v) => T + (H - T - B) * (1 - v / max);
  const ticks = [0, max / 2, max];
  const every = Math.ceil(data.length / Math.max(3, Math.floor(W / 90)));
  const pts = data.map((d, i) => (d.value == null ? null : [x(i), y(d.value)]));
  const prevPts = data.map((d, i) => (d.prev == null ? null : [x(i), y(d.prev)])).filter(Boolean);
  const runs = [];
  let cur = [];
  pts.forEach((p) => { if (p) cur.push(p); else if (cur.length) { runs.push(cur); cur = []; } });
  if (cur.length) runs.push(cur);

  return (
    <div ref={box}>
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height }} role="img">
      {ticks.map((v, i) => (
        <g key={i}>
          <line className="grid-line" x1={L} x2={W - R} y1={y(v)} y2={y(v)} vectorEffect="non-scaling-stroke" />
          <text className="axis" x={L - 8} y={y(v) + 4} textAnchor="end">{format(Math.round(v))}</text>
        </g>
      ))}
      {type === 'bars' ? data.map((d, i) => d.value > 0 && (
        <rect key={d.key} className={`bar-rect${highlight === d.key ? ' hi' : ''}`} x={xb(i) - bw / 2} y={y(d.value)} width={bw} height={Math.max(1, y(0) - y(d.value))} rx={Math.min(3, bw / 3)} />
      )) : (
        <>
          {prevPts.length > 1 && <path className="series ghost" d={smooth(prevPts)} vectorEffect="non-scaling-stroke" />}
          {runs.map((r, i) => r.length > 1 && <path key={`a${i}`} className="area" d={`${smooth(r)} L${r[r.length - 1][0]},${y(0)} L${r[0][0]},${y(0)} Z`} />)}
          {runs.map((r, i) => r.length > 1
            ? <path key={i} className="series" d={smooth(r)} vectorEffect="non-scaling-stroke" />
            : <circle key={i} className="pt" cx={r[0][0]} cy={r[0][1]} r="3.5" />)}
        </>
      )}
      {data.map((d, i) => i % every === 0 && (
        <text key={d.key} className="axis" x={type === 'bars' ? xb(i) : x(i)} y={H - 8} textAnchor="middle">{label ? label(d.key) : date(d.key, { day: 'numeric', month: 'short' })}</text>
      ))}
    </svg>
    </div>
  );
}

/** Rows with thin bars. The largest value gets the accent. */
export function Rank({ rows, format }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const top = rows.reduce((a, b) => (b.value > (a?.value ?? -Infinity) ? b : a), null)?.key;
  return (
    <div className="rank">
      {rows.map((r) => (
        <div key={r.key} className={`rank-row${r.key === top && r.value > 0 ? ' top' : ''}`}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.label}</span>
          <span className="num muted">{format(r.value)}</span>
          <div className="bar"><i style={{ transform: `scaleX(${r.value / max})` }} /></div>
        </div>
      ))}
    </div>
  );
}
