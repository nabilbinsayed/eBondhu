import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prayerTimesForDate, currentAndNextWaqt, salatSummary, BD_CITIES } from './salat.js';

test('Dhaka winter & summer prayer times match expected Bangladesh (Karachi/Hanafi) windows', () => {
  // Dhaka Dec 11: Fajr ~05:10-05:20, Sunrise ~06:28-06:36, Dhuhr ~11:52-11:58, Asr (Hanafi) ~15:35-15:45, Maghrib ~17:12-17:20, Isha ~18:30-18:40
  const winter = prayerTimesForDate('2026-12-11', { city: 'dhaka', madhab: 'hanafi' });
  assert.equal(winter.isFriday, true);
  assert.ok(winter.minutes.fajr >= 5 * 60 + 5 && winter.minutes.fajr <= 5 * 60 + 22, `Fajr ${winter.times.fajr}`);
  assert.ok(winter.minutes.dhuhr >= 11 * 60 + 48 && winter.minutes.dhuhr <= 12 * 60 + 2, `Dhuhr ${winter.times.dhuhr}`);
  assert.ok(winter.minutes.asr >= 15 * 60 + 30 && winter.minutes.asr <= 15 * 60 + 50, `Asr ${winter.times.asr}`);
  assert.ok(winter.minutes.maghrib >= 17 * 60 + 10 && winter.minutes.maghrib <= 17 * 60 + 22, `Maghrib ${winter.times.maghrib}`);
  assert.ok(winter.minutes.isha >= 18 * 60 + 25 && winter.minutes.isha <= 18 * 60 + 45, `Isha ${winter.times.isha}`);

  // Dhaka June 21: Fajr ~03:40-03:55, Maghrib ~18:45-18:55
  const summer = prayerTimesForDate('2026-06-21', { city: 'dhaka', madhab: 'hanafi' });
  assert.ok(summer.minutes.fajr >= 3 * 60 + 35 && summer.minutes.fajr <= 4 * 60, `Summer Fajr ${summer.times.fajr}`);
  assert.ok(summer.minutes.maghrib >= 18 * 60 + 42 && summer.minutes.maghrib <= 18 * 60 + 58, `Summer Maghrib ${summer.times.maghrib}`);

  // Shafi Asr is earlier than Hanafi Asr
  const shafi = prayerTimesForDate('2026-12-11', { city: 'dhaka', madhab: 'shafi' });
  assert.ok(shafi.minutes.asr < winter.minutes.asr);
});

test('Chattogram times are ~5-6 minutes earlier than Dhaka', () => {
  const dhaka = prayerTimesForDate('2026-12-11', { city: 'dhaka' });
  const ctg = prayerTimesForDate('2026-12-11', { city: 'chattogram' });
  assert.ok(ctg.minutes.dhuhr < dhaka.minutes.dhuhr);
  assert.ok(BD_CITIES.length >= 16);
});

test('currentAndNextWaqt and salatSummary compute waqt stats properly', () => {
  const pt = prayerTimesForDate('2026-12-11', { city: 'dhaka' });
  const cur = currentAndNextWaqt(pt, new Date(2026, 11, 11, 16, 0));
  assert.equal(cur.current, 'asr');
  assert.equal(cur.next, 'maghrib');
  assert.ok(cur.minutesUntilNext > 60);

  const logs = [
    { id: '2026-12-10', date: '2026-12-10', waqts: { fajr: 'prayed', dhuhr: 'jamaat', asr: 'prayed', maghrib: 'jamaat', isha: 'prayed' } },
    { id: '2026-12-11', date: '2026-12-11', waqts: { fajr: 'qaza', dhuhr: 'jamaat', asr: null, maghrib: null, isha: null } },
  ];
  const sum = salatSummary(logs, '2026-12-10', '2026-12-11');
  assert.equal(sum.fullDays, 1);
  assert.equal(sum.totalDone, 7);
  assert.equal(sum.totalJamaat, 3);
  assert.equal(sum.byWaqt.fajr.qaza, 1);
});
