import { useEffect, useMemo, useState } from 'react';
import { Check as CheckIcon, Users, Clock3 } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { save } from '../lib/db.js';
import { today, addDays } from '../lib/dates.js';
import { PROFILE_ID } from '../lib/program.js';
import * as reminders from '../lib/reminders.js';
import {
  WAQTS, BD_CITIES, DEFAULT_SALAT_CFG, prayerTimesForDate, currentAndNextWaqt, salatSummary,
  waqtLabel, formatTimeShort, cycleWaqtStatus,
} from '../lib/salat.js';
import { PageHeader, Stat, Seg, Switch, Field, Bar, useRows, useToast } from '../components/ui.jsx';

export default function Salat() {
  const { t, n, lang, date, mins } = usePrefs();
  const toast = useToast();
  const [day, setDay] = useState(today());
  const [rem, setRem] = useState(() => reminders.getRemindersConfig());
  const logs = useRows('salat_logs');
  const profiles = useRows('profile');

  useEffect(() => reminders.subscribeReminders(setRem), []);

  const profile = useMemo(() => (profiles || []).find((p) => p.id === PROFILE_ID) || null, [profiles]);
  const cfg = useMemo(() => ({ ...DEFAULT_SALAT_CFG, ...(profile?.salat || {}) }), [profile]);
  const pt = useMemo(() => prayerTimesForDate(day, cfg), [day, cfg]);
  const nowInfo = useMemo(() => (day === today() ? currentAndNextWaqt(pt) : null), [pt, day]);

  const last7 = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(today(), i - 6)), []);
  const sum7 = useMemo(() => salatSummary(logs || [], last7[0], today()), [logs, last7]);
  const sum30 = useMemo(() => salatSummary(logs || [], addDays(today(), -29), today()), [logs]);

  if (!logs || !profiles) return <div className="page" />;

  const logMap = new Map(logs.map((l) => [l.date || l.id, l]));
  const todayLog = logMap.get(day) || null;
  const updateCfg = async (patch) => {
    await save('profile', { ...(profile || {}), id: PROFILE_ID, salat: { ...cfg, ...patch } });
    reminders.syncAndroidAlarms().catch(() => {});
  };
  const toggleSalatReminder = async (v) => {
    if (v) {
      const p = await reminders.requestNotificationPermission();
      if (p !== 'granted') {
        toast(t('Allow notifications to receive reminders'));
        return;
      }
      reminders.updateRemindersConfig({ enabled: true, salatEnabled: true });
      toast(t('Salat reminders turned on'));
    } else {
      reminders.updateRemindersConfig({ salatEnabled: false });
    }
  };

  const statusText = (st) => (
    st === 'jamaat' ? t('Jama’at') : st === 'qaza' ? t('Qaza') : st === 'prayed' ? t('Prayed') : t('Not logged')
  );

  return (
    <div className="page">
      <PageHeader
        eyebrow={nowInfo ? t('Next: {w} in {t}', { w: waqtLabel(t, nowInfo.next, pt.isFriday), t: mins(nowInfo.minutesUntilNext) }) : date(day, { weekday: 'long' })}
        title={t('Salat')}
        sub={t('Tap a waqt to log it. Tap again to mark Jama’at or Qaza.')}
      >
        <input className="input" type="date" style={{ width: 156 }} value={day} max={today()} onChange={(e) => e.target.value && setDay(e.target.value)} />
      </PageHeader>

      <section className="card" style={{ marginBottom: 20 }}>
        <div className="salat-row">
          {WAQTS.map((w) => {
            const st = todayLog?.waqts?.[w] || null;
            const active = nowInfo?.current === w;
            return (
              <button
                key={w}
                type="button"
                className={`salat-pill${st ? ` st-${st}` : ''}${active ? ' current' : ''}`}
                onClick={() => cycleWaqtStatus(day, todayLog, w, cfg.trackJamaat)}
              >
                <span className="salat-name">{waqtLabel(t, w, pt.isFriday)}</span>
                {cfg.showTimes && <span className="salat-time num">{formatTimeShort(pt.times[w], lang, n)}</span>}
                <span className="salat-state">
                  {st === 'jamaat' ? <Users size={13} strokeWidth={1.75} /> : st === 'qaza' ? <Clock3 size={13} strokeWidth={1.75} /> : st === 'prayed' ? <CheckIcon size={13} strokeWidth={2} /> : null}
                  {statusText(st)}
                </span>
              </button>
            );
          })}
        </div>
        {cfg.showTimes && (
          <p className="xs muted" style={{ marginTop: 12 }}>
            {t('Sunrise: {t}', { t: formatTimeShort(pt.times.sunrise, lang, n) })} · {lang === 'bn' ? BD_CITIES.find((c) => c.id === cfg.city)?.bn : BD_CITIES.find((c) => c.id === cfg.city)?.name} ({cfg.madhab === 'hanafi' ? t('Hanafi') : t('Shafi')})
          </p>
        )}
      </section>

      <div className="grid cols-4" style={{ marginBottom: 20 }}>
        <Stat label={t('Last 7 days')} value={`${n(Math.round(sum7.rate * 100))}%`} unit={`(${n(sum7.totalDone)}/${n(sum7.totalPossible)})`} />
        <Stat label={t('Last 30 days')} value={`${n(Math.round(sum30.rate * 100))}%`} />
        <Stat label={t('Full 5/5 days (30d)')} value={n(sum30.fullDays)} />
        <Stat label={t('In Jama’at (30d)')} value={n(sum30.totalJamaat)} />
      </div>

      <div className="grid split">
        <section className="card">
          <div className="card-h">
            <h2>{t('Last 7 days by waqt')}</h2>
            <span className="meta">{t('Tap any day above to edit')}</span>
          </div>
          <div className="salat-grid">
            <div className="salat-grid-row salat-grid-head">
              <span />
              {last7.map((k) => (
                <button key={k} type="button" className={`salat-day-h${k === day ? ' on' : ''}`} onClick={() => setDay(k)}>
                  {date(k, { weekday: 'short' })}
                </button>
              ))}
            </div>
            {WAQTS.map((w) => (
              <div key={w} className="salat-grid-row">
                <span className="small sub">{waqtLabel(t, w, false)}</span>
                {last7.map((k) => {
                  const st = logMap.get(k)?.waqts?.[w] || null;
                  return (
                    <button
                      key={k}
                      type="button"
                      className={`salat-cell${st ? ` st-${st}` : ''}`}
                      title={`${date(k)} · ${waqtLabel(t, w, false)} · ${statusText(st)}`}
                      onClick={() => cycleWaqtStatus(k, logMap.get(k), w, cfg.trackJamaat)}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </section>

        <section className="card stack">
          <div className="card-h" style={{ marginBottom: 4 }}><h2>{t('30-day consistency')}</h2></div>
          {WAQTS.map((w) => (
            <div key={w}>
              <div className="row between xs" style={{ marginBottom: 4 }}>
                <span className="sub">{waqtLabel(t, w, false)}</span>
                <span className="num muted">{n(Math.round(sum30.byWaqt[w].rate * 100))}%</span>
              </div>
              <Bar pct={sum30.byWaqt[w].rate} />
            </div>
          ))}

          <div className="stack" style={{ paddingTop: 14, borderTop: '1px solid var(--line)', gap: 12 }}>
            <Field label={t('City (offline prayer times)')}>
              <select className="select" value={cfg.city} onChange={(e) => updateCfg({ city: e.target.value })}>
                {BD_CITIES.map((c) => <option key={c.id} value={c.id}>{lang === 'bn' ? c.bn : c.name}</option>)}
              </select>
            </Field>
            <div className="field">
              <span>{t('Asr calculation')}</span>
              <Seg
                full
                value={cfg.madhab}
                onChange={(v) => updateCfg({ madhab: v })}
                options={[{ value: 'hanafi', label: t('Hanafi') }, { value: 'shafi', label: t('Shafi') }]}
              />
            </div>
            <div className="row between">
              <span className="small sub">{t('Show waqt times')}</span>
              <Switch on={!!cfg.showTimes} onChange={(v) => updateCfg({ showTimes: v })} label={t('Show waqt times')} />
            </div>
            <div className="row between">
              <span className="small sub">{t('Track Jama’at')}</span>
              <Switch on={!!cfg.trackJamaat} onChange={(v) => updateCfg({ trackJamaat: v })} label={t('Track Jama’at')} />
            </div>
            <div className="row between">
              <div>
                <div className="small sub">{t('Salat waqt reminders')}</div>
                <div className="xs muted">{t('Offline alerts at each prayer time')}</div>
              </div>
              <Switch on={!!rem.salatEnabled} onChange={toggleSalatReminder} label={t('Salat waqt reminders')} />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
