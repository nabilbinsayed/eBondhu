import { Pause, Play, RotateCcw, SkipForward, Square } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { useFocus } from '../lib/focus.jsx';
import { today } from '../lib/dates.js';
import { sumBy } from '../lib/stats.js';
import { Field, Seg, useRows } from '../components/ui.jsx';
import { ToolHeader } from './ToolHeader.jsx';
import { PROFILE_ID, currentCourses } from '../lib/program.js';

const PRESETS = [[25, 5], [50, 10], [90, 15]];

function Dial({ remaining, total, phase }) {
  const { t } = usePrefs();
  const R = 140, C = 2 * Math.PI * R;
  const frac = total ? remaining / total : 0;
  const m = Math.floor(remaining / 60), s = String(remaining % 60).padStart(2, '0');
  return (
    <div className="dial-wrap">
      <div className="dial">
        <svg viewBox="0 0 320 320">
          <g className="ticks">
            {Array.from({ length: 60 }, (_, i) => {
              const a = (i / 60) * 2 * Math.PI, r1 = 156, r2 = i % 5 === 0 ? 150 : 153;
              return <line key={i} x1={160 + r1 * Math.cos(a)} y1={160 + r1 * Math.sin(a)} x2={160 + r2 * Math.cos(a)} y2={160 + r2 * Math.sin(a)} strokeWidth="1" />;
            })}
          </g>
          <circle className="track" cx="160" cy="160" r={R} fill="none" strokeWidth="6" />
          <circle className="prog" cx="160" cy="160" r={R} fill="none" strokeWidth="6" strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C * (1 - frac)} style={phase === 'break' ? { stroke: 'var(--heat-2)' } : undefined} />
        </svg>
        <div className="dial-center">
          <div className="dial-time">{m}:{s}</div>
          <div className="dial-label">{phase === 'focus' ? t('Focus') : t('Break')}</div>
        </div>
      </div>
    </div>
  );
}

export default function Focus() {
  const { t, mins } = usePrefs();
  const f = useFocus();
  const subjects = useRows('subjects');
  const profiles = useRows('profile');
  const courses = currentCourses(subjects, profiles?.find((x) => x.id === PROFILE_ID), f.subjectId);
  const sessions = useRows('sessions');
  const todays = (sessions || []).filter((s) => s.date === today());
  const preset = PRESETS.findIndex(([a, b]) => a === f.focusMin && b === f.breakMin);

  return (
    <div className="page narrow">
      <ToolHeader title={t('Focus timer')} sub={t('Today: {t} in {n} sessions', { t: mins(sumBy(todays, (s) => s.minutes)), n: todays.length })} />
      <section className="card">
        <Dial remaining={f.remaining} total={f.total} phase={f.phase} />
        <div className="row" style={{ justifyContent: 'center', gap: 8, marginTop: 8 }}>
          <button className="btn icon" onClick={f.reset} aria-label={t('Reset')} title={t('Reset')}><RotateCcw size={16} strokeWidth={1.5} /></button>
          {f.running
            ? <button className="btn lg" onClick={f.pause} style={{ minWidth: 140 }}><Pause size={16} strokeWidth={1.5} />{t('Pause')}</button>
            : <button className="btn primary lg" onClick={f.start} style={{ minWidth: 140 }}><Play size={16} strokeWidth={1.5} />{f.remaining < f.total ? t('Resume') : t('Start')}</button>}
          {f.phase === 'focus'
            ? <button className="btn icon" onClick={f.finishEarly} aria-label={t('Finish and save')} title={t('Finish and save')}><Square size={14} strokeWidth={1.5} /></button>
            : <button className="btn icon" onClick={f.skip} aria-label={t('Skip break')} title={t('Skip break')}><SkipForward size={16} strokeWidth={1.5} /></button>}
        </div>
        <div className="stack" style={{ marginTop: 32, paddingTop: 24, borderTop: '1px solid var(--line)' }}>
          <div className="field"><span>{t('Length')}</span>
            <Seg full value={preset} onChange={(i) => f.configure({ focusMin: PRESETS[i][0], breakMin: PRESETS[i][1] })}
              options={PRESETS.map(([a, b], i) => ({ value: i, label: t('{a} + {b} min', { a, b }) }))} />
          </div>
          <div className="grid cols-2">
            <Field label={t('Subject')}>
              <select className="select" value={f.subjectId} onChange={(e) => f.configure({ subjectId: e.target.value })}>
                <option value="">{t('None')}</option>
                {courses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label={t('Working on')}><input className="input" value={f.label} onChange={(e) => f.configure({ label: e.target.value })} placeholder={t('Chapter 4 exercises')} /></Field>
          </div>
        </div>
      </section>
      <p className="xs muted" style={{ marginTop: 12 }}>{t('Stopping early with the square button saves the minutes you’ve done.')}</p>
    </div>
  );
}
