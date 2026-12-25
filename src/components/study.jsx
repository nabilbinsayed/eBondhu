import { useState } from 'react';
import { FileUp } from 'lucide-react';
import { strFromU8 } from 'fflate';
import { usePrefs } from '../lib/prefs.jsx';
import { save, remove } from '../lib/db.js';
import { openFile } from '../lib/platform.js';
import { SCALES, gradeForPercent } from '../lib/grades.js';
import { BUNDLED, PROFILE_ID, validateProgram, applyProgram, chooseElective, forgetProgram, isGpaEnabled } from '../lib/program.js';
import { Sheet, Field, Seg, Switch, useToast } from './ui.jsx';

export const scaleOptions = (t) => [
  ...Object.entries(SCALES).map(([value, s]) => ({ value, label: t(s.name) })),
  { value: 'points', label: t('Grade points only') },
];

const scaleHint = (t, value) => value === 'points'
  ? t('Type the grade point for each course')
  : t('Pick A+, A, A- … for each course');

/** Letter grades or plain grade points, as two clear choices. */
export function ScalePicker({ value, onChange }) {
  const { t } = usePrefs();
  return (
    <div className="stack" style={{ gap: 8 }} role="radiogroup">
      {scaleOptions(t).map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className={`pick${value === o.value ? ' on' : ''}`} onClick={() => onChange(o.value)}>
          <span className="grow">
            <span className="t" style={{ display: 'block' }}>{o.label}</span>
            <span className="d">{scaleHint(t, o.value)}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

/** Optional GPA/CGPA toggle and degree program setup. */
export function ProgramSheet({ profile, program, onClose }) {
  const { t } = usePrefs();
  const toast = useToast();
  const [gpaOn, setGpaOn] = useState(() => isGpaEnabled(profile, []));
  const [prog, setProg] = useState(() => program || null);
  const [term, setTerm] = useState(() => profile?.currentTerm || program?.terms?.[0]?.key || '');
  const [past, setPast] = useState(!profile?.programId);
  const [scale, setScale] = useState(profile?.scale || program?.gradingScale || 'bd-ugc');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const bytes = await openFile('.json');
    if (!bytes) return;
    try {
      const p = JSON.parse(strFromU8(bytes));
      if (!validateProgram(p)) throw new Error();
      setGpaOn(true);
      setProg(p);
      setTerm(p.terms[0].key);
      setScale(p.gradingScale || scale);
    } catch { toast(t('That isn’t a program file')); }
  };

  const go = async () => {
    setBusy(true);
    try {
      if (gpaOn && prog) {
        const count = await applyProgram(prog, { currentTerm: term || prog.terms[0].key, includePast: past, scale });
        toast(count ? t('{n} courses added', { n: count }) : t('Saved'));
      } else {
        await save('profile', {
          ...(profile || {}),
          id: PROFILE_ID,
          trackGpa: gpaOn,
          scale,
          ...(prog ? {} : { programId: null, program: null, currentTerm: null }),
        });
        toast(t('Saved'));
      }
      onClose();
    } catch (e) {
      console.error(e);
      toast(t('Couldn’t save. Try again.'));
      setBusy(false);
    }
  };

  const choices = [
    ...BUNDLED,
    ...(prog && !BUNDLED.some((b) => b.id === prog.id) ? [prog] : []),
  ];

  return (
    <Sheet title={t('GPA & Degree')} onClose={onClose} footer={<>
      {profile?.programId && (
        <button className="btn ghost left" onClick={async () => { await forgetProgram(); setProg(null); toast(t('Saved')); onClose(); }}>
          {t('Stop using a program')}
        </button>
      )}
      <button className="btn" onClick={onClose}>{t('Cancel')}</button>
      <button className="btn primary" disabled={busy} onClick={go}>{t('Save')}</button>
    </>}>
      <div className="row between" style={{ gap: 16 }}>
        <div>
          <div className="small" style={{ fontWeight: 600 }}>{t('Track GPA & CGPA')}</div>
          <div className="xs muted">{t('Show grades, credits and the Results tab inside Study')}</div>
        </div>
        <Switch on={gpaOn} onChange={setGpaOn} label={t('Track GPA & CGPA')} />
      </div>

      {gpaOn && (
        <div className="stack" style={{ paddingTop: 12, borderTop: '1px solid var(--line)' }}>
          <div className="field"><span>{t('Grading')}</span><ScalePicker value={scale} onChange={setScale} /></div>

          <div className="field">
            <span>{t('Curriculum template (optional)')}</span>
            <p className="xs muted" style={{ marginBottom: 4 }}>{t('Leave on custom subjects, or pick a program to fill in courses and syllabus topics term by term.')}</p>
            <div className="stack" style={{ gap: 8 }}>
              <button
                type="button"
                className={`pick${!prog ? ' on' : ''}`}
                onClick={() => setProg(null)}
              >
                <span className="grow">
                  <span className="t" style={{ display: 'block' }}>{t('Custom subjects (no template)')}</span>
                  <span className="d">{t('Add your own subjects and credits anytime')}</span>
                </span>
              </button>
              {choices.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`pick${prog?.id === p.id ? ' on' : ''}`}
                  onClick={() => { setProg(p); setTerm(p.terms[0].key); }}
                >
                  <span className="grow">
                    <span className="t" style={{ display: 'block' }}>{p.short || p.name}</span>
                    <span className="d">{t('{n} terms · {c} credits', { n: p.terms.length, c: p.totalCredits })}</span>
                  </span>
                </button>
              ))}
              <button type="button" className="btn ghost" style={{ justifyContent: 'flex-start' }} onClick={load}>
                <FileUp size={16} strokeWidth={1.5} />{t('Load a program file')}
              </button>
            </div>
          </div>

          {prog && (
            <>
              <Field label={t('Current term')}>
                <select className="select" value={term} onChange={(e) => setTerm(e.target.value)}>
                  {prog.terms.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
                </select>
              </Field>
              <div className="row between">
                <div><div className="small" style={{ fontWeight: 500 }}>{t('Add earlier terms too')}</div><div className="xs muted">{t('So you can record past results and see your CGPA')}</div></div>
                <Switch on={past} onChange={setPast} label={t('Add earlier terms too')} />
              </div>
            </>
          )}
        </div>
      )}
    </Sheet>
  );
}

export function ElectiveSheet({ subject, program, onClose }) {
  const { t, credits } = usePrefs();
  const group = program?.electives?.[subject.elective];
  return (
    <Sheet title={t('Choose your elective')} onClose={onClose}>
      <p className="small sub">{group?.label}</p>
      <div className="stack" style={{ gap: 8 }}>
        {(group?.courses || []).map((c) => (
          <button key={c.code + c.name} type="button" className="pick" onClick={async () => { await chooseElective(subject, c); onClose(); }}>
            <span className="grow">
              <span className="t" style={{ display: 'block' }}>{c.name}</span>
              <span className="d">{[c.code, credits(c.credits)].join(' · ')}</span>
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

export function SubjectSheet({ subject, scale, gpaOn = false, onClose }) {
  const { t, n } = usePrefs();
  const letters = SCALES[scale]?.grades || null;
  const showGpaFields = gpaOn || !!(subject?.grade || (subject?.gradePoint != null && subject?.gradePoint !== '') || subject?.termKey);
  const [f, setF] = useState({
    name: '',
    code: '',
    credits: showGpaFields ? 3 : 0,
    term: '',
    kind: 'theory',
    gradePoint: '',
    grade: '',
    ...subject,
    topicsText: (subject?.topics || []).join('\n'),
  });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e }));
  const submit = async (e) => {
    e?.preventDefault();
    if (!f.name.trim()) return;
    const gp = letters ? null : f.gradePoint === '' || f.gradePoint == null ? null : Number(f.gradePoint);
    await save('subjects', {
      ...(subject?.id ? { id: subject.id } : {}),
      name: f.name.trim(),
      code: (f.code || '').trim(),
      credits: showGpaFields ? Number(f.credits) || 0 : Number(subject?.credits) || 0,
      term: (f.term || '').trim(),
      kind: f.kind,
      grade: showGpaFields && letters ? f.grade || null : subject?.grade || null,
      gradePoint: showGpaFields ? gp : subject?.gradePoint ?? null,
      topics: f.topicsText.split('\n').map((x) => x.trim()).filter(Boolean),
      archived: !!f.archived,
    });
    onClose();
  };
  return (
    <Sheet title={subject?.id ? t('Edit course') : t('New course')} onClose={onClose} footer={<>
      {subject?.id && <button className="btn ghost danger left" onClick={async () => { await remove('subjects', subject.id); onClose(); }}>{t('Delete')}</button>}
      <button className="btn" onClick={onClose}>{t('Cancel')}</button>
      <button className="btn primary" onClick={submit} disabled={!f.name.trim()}>{t('Save')}</button>
    </>}>
      <form className="stack" onSubmit={submit}>
        <Field label={t('Name')}><input className="input" value={f.name} onChange={set('name')} placeholder={t('Physics')} /></Field>
        <div className="grid cols-2">
          <Field label={t('Course code')} hint={t('Optional')}><input className="input" value={f.code || ''} onChange={set('code')} /></Field>
          {showGpaFields && (
            <Field label={t('Term')} hint={t('Optional')}><input className="input" value={f.term || ''} onChange={set('term')} placeholder={t('Spring 2026')} disabled={!!subject?.termKey} /></Field>
          )}
        </div>
        {showGpaFields && (
          <>
            <div className="grid cols-2">
              <Field label={t('Credits')}><input className="input" type="number" step="0.25" inputMode="decimal" value={f.credits} onChange={set('credits')} /></Field>
              <div className="field"><span>{t('Type')}</span><Seg full value={f.kind || 'theory'} onChange={set('kind')} options={[{ value: 'theory', label: t('Theory') }, { value: 'sessional', label: t('Sessional') }]} /></div>
            </div>
            {letters ? (
              <Field label={t('Grade')} hint={t('Leave empty until results are out')}>
                <select className="select" value={f.grade || ''} onChange={set('grade')}>
                  <option value="">{t('Not yet')}</option>
                  {letters.map((g) => <option key={g.letter} value={g.letter}>{g.letter} · {n(g.gp)}</option>)}
                </select>
              </Field>
            ) : (
              <Field label={t('Grade point')} hint={t('Out of 4. Leave empty until you have it')}><input className="input" type="number" step="0.01" min="0" max="4" inputMode="decimal" value={f.gradePoint ?? ''} onChange={set('gradePoint')} /></Field>
            )}
          </>
        )}
        <Field label={t('Syllabus topics')} hint={t('One per line. Tick them off in the Syllabus tab.')}>
          <textarea className="textarea" style={{ minHeight: 120 }} value={f.topicsText} onChange={set('topicsText')} />
        </Field>
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

/** What a mark is worth on the chosen scale, e.g. "78% · B+". */
export function markGrade(scale, score, outOf) {
  const pct = (Number(score) / Number(outOf)) * 100;
  return { pct, grade: gradeForPercent(scale, pct) };
}
