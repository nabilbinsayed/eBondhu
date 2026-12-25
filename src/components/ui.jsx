import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Check as CheckIcon, Minus, Plus, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { all } from '../lib/db.js';
import { usePrefs } from '../lib/prefs.jsx';
import { haptic } from '../lib/android.js';
import { useBackHandler } from '../lib/back.js';
import { Bondhu } from './Bondhu.jsx';

/** Live rows of a collection (deleted ones filtered out). */
export function useRows(table, deps = []) {
  return useLiveQuery(() => all(table), deps) ?? null;
}

export function PageHeader({ eyebrow, title, sub, children }) {
  return (
    <header className="ph">
      <div className="ph-text">
        {eyebrow && <div className="ph-eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {sub && <p className="ph-sub">{sub}</p>}
      </div>
      {children && <div className="ph-actions">{children}</div>}
    </header>
  );
}

export function Sheet({ title, onClose, children, footer, wide }) {
  const ref = useRef(null);
  useBackHandler(true, () => { onClose(); return true; });
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    // Focus the first field only with a mouse; on phones it would pop the keyboard up.
    if (window.matchMedia?.('(pointer: fine)').matches) {
      ref.current?.querySelector('input, textarea, select, button:not(.sheet-x)')?.focus();
    }
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); html.style.overflow = prev; };
  }, [onClose]);
  // Rendered at the document root so no page transform or z-index can trap it.
  return createPortal(
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`sheet${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="sheet-h">
          <h2>{title}</h2>
          <button className="btn ghost icon sm sheet-x" onClick={onClose} aria-label="Close"><X size={18} strokeWidth={1.5} /></button>
        </div>
        <div className="sheet-b">{children}</div>
        {footer && <div className="sheet-f">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Field({ label, hint, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <em className="hint" style={{ fontStyle: 'normal' }}>{hint}</em>}
    </label>
  );
}

export function Seg({ options, value, onChange, full }) {
  return (
    <div className={`seg${full ? ' full' : ''}`} role="radiogroup">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value}
          className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Scale({ value, onChange, max = 5, labels }) {
  const { n } = usePrefs();
  return (
    <div className="scale" role="radiogroup">
      {Array.from({ length: max }, (_, i) => i + 1).map((v) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} title={labels?.[v - 1]}
          className={value === v ? 'on' : ''} onClick={() => { haptic('light'); onChange(value === v ? null : v); }}>
          {n(v)}
        </button>
      ))}
    </div>
  );
}

export function Check({ on, onChange, label }) {
  return (
    <button type="button" role="checkbox" aria-checked={!!on} aria-label={label}
      className={`check${on ? ' on' : ''}`} onClick={() => { haptic('light'); onChange(!on); }}>
      {on && <CheckIcon size={14} strokeWidth={2.5} />}
    </button>
  );
}

export function Stepper({ value, onChange, step = 1, min = 0, label }) {
  const v = value === '' || value == null ? '' : Number(value);
  const bump = (d) => { haptic('light'); onChange(Math.max(min, Math.round(((Number(v) || 0) + d) * 100) / 100)); };
  return (
    <div className="stepper">
      <button type="button" onClick={() => bump(-step)} aria-label="−"><Minus size={14} strokeWidth={1.5} /></button>
      <input type="number" inputMode="decimal" value={v} aria-label={label}
        onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
      <button type="button" onClick={() => bump(step)} aria-label="+"><Plus size={14} strokeWidth={1.5} /></button>
    </div>
  );
}

export function Switch({ on, onChange, label, disabled }) {
  return <button type="button" role="switch" aria-checked={!!on} aria-label={label} disabled={disabled} className={`switch${on ? ' on' : ''}`} onClick={() => { if (!disabled) { haptic('light'); onChange(!on); } }} />;
}

export function Empty({ title, children, action, mood = 'content' }) {
  return (
    <div className="empty">
      {mood && <Bondhu mood={mood} size={88} />}
      <div className="empty-title">{title}</div>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function Stat({ label, value, unit, delta, deltaLabel, better = 'up' }) {
  const { n, t } = usePrefs();
  let cls = '';
  if (delta != null && delta !== 0) cls = (delta > 0) === (better === 'up') ? 'up' : 'down';
  return (
    <div className="card stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}{unit && <small>{unit}</small>}</div>
      {delta != null && (
        <div className="stat-delta">
          <span className={cls}>{delta > 0 ? '+' : delta < 0 ? '−' : '±'}{n(Math.abs(Math.round(delta * 10) / 10))}</span> {deltaLabel || t('vs previous')}
        </div>
      )}
    </div>
  );
}

export function Bar({ pct }) {
  return <div className="bar"><i style={{ transform: `scaleX(${Math.max(0, Math.min(1, pct))})` }} /></div>;
}

// ── Toasts ──────────────────────────────────────────────────────

const ToastCtx = createContext(() => {});
export function ToastProvider({ children }) {
  const [msg, setMsg] = useState(null);
  const timer = useRef();
  const show = useCallback((m) => {
    setMsg(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 2600);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg && <div className="toast" role="status">{msg}</div>}
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);
