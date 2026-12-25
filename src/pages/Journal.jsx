import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Phone, Plus, Trash2 } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { save, remove, newId, db } from '../lib/db.js';
import { today } from '../lib/dates.js';
import { PageHeader, Empty, Scale, useRows } from '../components/ui.jsx';

export function HelpLine() {
  const { t } = usePrefs();
  return (
    <div className="help-line">
      <Phone size={18} strokeWidth={1.5} />
      <div>
        <div>{t('Going through something hard? Kaan Pete Roi listens, in confidence.')}</div>
        <div className="small sub" style={{ marginTop: 4 }}>
          <a href="tel:09612119911">09612-119911</a> · {t('3 pm to 3 am, every day')} · {t('In danger now, call')} <a href="tel:999">999</a>
        </div>
      </div>
    </div>
  );
}

function Editor({ id }) {
  const { t, date } = usePrefs();
  const nav = useNavigate();
  const [e, setE] = useState(null);
  const timer = useRef();
  const dirtyRef = useRef(null);

  const flush = () => {
    clearTimeout(timer.current);
    timer.current = null;
    const pending = dirtyRef.current;
    if (!pending) return;
    dirtyRef.current = null;
    if (pending.title || pending.body || pending.good?.some(Boolean) || pending.mood) {
      save('journal', pending).catch(() => {});
    }
  };

  useEffect(() => {
    let live = true;
    db.journal.get(id).then((row) => {
      if (!live) return;
      setE(row && !row.deleted ? row : { id, date: today(), title: '', body: '', mood: null, good: ['', '', ''] });
    });
    return () => { live = false; };
  }, [id]);

  const update = (patch) => {
    setE((x) => {
      const next = { ...x, ...patch };
      dirtyRef.current = next;
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, 500);
      return next;
    });
  };
  useEffect(() => {
    const onVis = () => { if (document.hidden) flush(); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      flush();
    };
  }, []);

  if (!e) return <div className="page narrow" />;
  return (
    <div className="page narrow">
      <div className="row between" style={{ marginBottom: 16 }}>
        <Link to="/journal" className="btn ghost sm" onClick={flush}><ArrowLeft size={16} strokeWidth={1.5} />{t('Journal')}</Link>
        <button className="btn ghost sm danger" onClick={async () => { clearTimeout(timer.current); dirtyRef.current = null; await remove('journal', e.id); nav('/journal'); }}>
          <Trash2 size={16} strokeWidth={1.5} />{t('Delete')}
        </button>
      </div>
      <div className="ph-text" style={{ marginBottom: 24 }}>
        <div className="ph-eyebrow">
          <input type="date" className="input bare small muted" style={{ width: 'auto' }} value={e.date} onChange={(ev) => update({ date: ev.target.value })} aria-label={t('Date')} />
        </div>
        <input className="input bare" style={{ font: '400 32px/1.2 var(--font-display)' }} value={e.title} placeholder={date(e.date, { weekday: 'long', day: 'numeric', month: 'long' })} onChange={(ev) => update({ title: ev.target.value })} aria-label={t('Title')} />
      </div>
      <div className="stack-lg">
        <textarea className="textarea jr-body" style={{ minHeight: 280 }} value={e.body} onChange={(ev) => update({ body: ev.target.value })} placeholder={t('What happened today, what’s on your mind…')} />
        <div className="field"><span>{t('Mood')}</span><Scale value={e.mood ?? null} onChange={(v) => update({ mood: v })} /></div>
        <div className="field">
          <span>{t('Three good things')}</span>
          <div className="jr-good">
            {[0, 1, 2].map((i) => (
              <label key={i}><i>{i + 1}</i>
                <input className="input" value={e.good?.[i] || ''} onChange={(ev) => { const g = [...(e.good || ['', '', ''])]; g[i] = ev.target.value; update({ good: g }); }} />
              </label>
            ))}
          </div>
        </div>
        <p className="xs muted">{t('Saved on this device as you type')}</p>
        <HelpLine />
      </div>
    </div>
  );
}

export default function Journal() {
  const { t, date } = usePrefs();
  const { id } = useParams();
  const nav = useNavigate();
  const rows = useRows('journal');
  if (id) return <Editor id={id} key={id} />;
  if (!rows) return <div className="page narrow" />;
  const list = [...rows].sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt);
  const write = () => nav(`/journal/${newId()}`);

  return (
    <div className="page narrow">
      <PageHeader title={t('Journal')} sub={t('Private notes. They stay on your devices.')}>
        <button className="btn primary" onClick={write}><Plus size={16} strokeWidth={1.5} />{t('New entry')}</button>
      </PageHeader>
      <section className="card flush">
        {!list.length ? (
          <Empty title={t('Nothing written yet')} action={<button className="btn primary" onClick={write}>{t('Write the first entry')}</button>}>
            {t('A few lines a day is enough. Writing down three good things helps more than it sounds.')}
          </Empty>
        ) : (
          <div className="list">
            {list.map((e) => (
              <Link key={e.id} to={`/journal/${e.id}`} className="li clickable" style={{ textDecoration: 'none', alignItems: 'flex-start', paddingTop: 14, paddingBottom: 14 }}>
                <div className="num xs muted" style={{ width: 56, paddingTop: 2 }}>{date(e.date, { day: 'numeric', month: 'short' })}</div>
                <div className="li-main">
                  <div className="li-title">{e.title || date(e.date, { weekday: 'long' })}</div>
                  <div className="small sub" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', marginTop: 2 }}>
                    {e.body || (e.good || []).filter(Boolean).join(' · ')}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
      <div style={{ marginTop: 32 }}><HelpLine /></div>
    </div>
  );
}
