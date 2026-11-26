process.env.TZ = 'Asia/Dhaka';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseICS, expand, onDay, wallToMs } from './ical.js';

const cal = (body) => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nX-WR-CALNAME:Class routine\r\n${body}END:VCALENDAR\r\n`;
const day = (s) => new Date(`${s}T00:00:00+06:00`).getTime();

test('parses a timed event with a zone, folded lines and escapes', () => {
  const { name, events } = parseICS(cal([
    'BEGIN:VEVENT', 'UID:a1', 'DTSTART;TZID=Asia/Dhaka:20261201T090000', 'DTEND;TZID=Asia/Dhaka:20261201T095000',
    'SUMMARY:CSE-301 Data\\, Networks', 'LOCATION:Room 301\\nAcademic building',
    ' 2', 'BEGIN:VALARM', 'SUMMARY:ignored', 'END:VALARM', 'END:VEVENT', '',
  ].join('\r\n')));
  assert.equal(name, 'Class routine');
  assert.equal(events.length, 1);
  assert.equal(events[0].title, 'CSE-301 Data, Networks');
  assert.equal(events[0].location, 'Room 301\nAcademic building2');
  const [o] = expand(events, day('2026-12-01'), day('2026-12-02'));
  assert.equal(o.start, Date.parse('2026-12-01T03:00:00Z'));
  assert.equal(o.end - o.start, 50 * 60000);
});

test('converts other zones and UTC to the right instant', () => {
  assert.equal(wallToMs({ y: 2026, m: 7, d: 1, h: 9, mi: 0, s: 0 }, 'America/New_York'), Date.parse('2026-07-01T13:00:00Z'));
  assert.equal(wallToMs({ y: 2026, m: 1, d: 1, h: 9, mi: 0, s: 0 }, 'America/New_York'), Date.parse('2026-01-01T14:00:00Z'));
  assert.equal(wallToMs({ y: 2026, m: 1, d: 1, h: 9, mi: 0, s: 0 }, 'UTC'), Date.parse('2026-01-01T09:00:00Z'));
  // Unknown zone names fall back to local time instead of failing
  assert.equal(wallToMs({ y: 2026, m: 1, d: 1, h: 9, mi: 0, s: 0 }, 'Bangladesh Standard Time'), Date.parse('2026-01-01T03:00:00Z'));
});

test('weekly classes repeat on their days, minus exceptions and moved ones', () => {
  const { events } = parseICS(cal([
    'BEGIN:VEVENT', 'UID:c', 'SUMMARY:Algorithms', 'DTSTART;TZID=Asia/Dhaka:20261201T100000', 'DTEND;TZID=Asia/Dhaka:20261201T105000',
    'RRULE:FREQ=WEEKLY;BYDAY=TU,TH;UNTIL=20261231T235959Z', 'EXDATE;TZID=Asia/Dhaka:20261208T100000', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:c', 'SUMMARY:Algorithms (room change)', 'RECURRENCE-ID;TZID=Asia/Dhaka:20261210T100000',
    'DTSTART;TZID=Asia/Dhaka:20261210T140000', 'DTEND;TZID=Asia/Dhaka:20261210T145000', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:c', 'STATUS:CANCELLED', 'RECURRENCE-ID;TZID=Asia/Dhaka:20261215T100000',
    'DTSTART;TZID=Asia/Dhaka:20261215T100000', 'END:VEVENT', '',
  ].join('\r\n')));
  const occ = expand(events, day('2026-11-01'), day('2027-02-01'));
  const days = occ.map((o) => new Date(o.start).toLocaleDateString('en-CA'));
  // Tue/Thu in December, without the 8th (EXDATE) and the 15th (cancelled)
  assert.deepEqual(days, ['2026-12-01', '2026-12-03', '2026-12-10', '2026-12-17', '2026-12-22', '2026-12-24', '2026-12-29', '2026-12-31']);
  const moved = occ.find((o) => o.title.includes('room change'));
  assert.equal(new Date(moved.start).getHours(), 14);
});

test('COUNT and INTERVAL', () => {
  const { events } = parseICS(cal([
    'BEGIN:VEVENT', 'UID:x', 'SUMMARY:Lab', 'DTSTART:20261201T040000Z', 'DURATION:PT3H',
    'RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=3', 'END:VEVENT', '',
  ].join('\r\n')));
  const occ = expand(events, day('2026-11-01'), day('2027-06-01'));
  assert.deepEqual(occ.map((o) => new Date(o.start).toISOString().slice(0, 10)), ['2026-12-01', '2026-12-15', '2026-12-29']);
  assert.equal(occ[0].end - occ[0].start, 3 * 3600000);
});

test('only occurrences inside the window, even for old series', () => {
  const { events } = parseICS(cal([
    'BEGIN:VEVENT', 'UID:d', 'SUMMARY:Standup', 'DTSTART:20200101T030000Z', 'DTEND:20200101T031500Z',
    'RRULE:FREQ=DAILY', 'END:VEVENT', '',
  ].join('\r\n')));
  const occ = expand(events, day('2026-12-01'), day('2026-12-08'));
  assert.equal(occ.length, 7);
});

test('monthly by weekday and by month day', () => {
  const { events } = parseICS(cal([
    'BEGIN:VEVENT', 'UID:m1', 'SUMMARY:Club', 'DTSTART;TZID=Asia/Dhaka:20260105T180000', 'RRULE:FREQ=MONTHLY;BYDAY=-1FR;COUNT=3', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:m2', 'SUMMARY:Rent', 'DTSTART;VALUE=DATE:20260131', 'RRULE:FREQ=MONTHLY', 'END:VEVENT', '',
  ].join('\r\n')));
  const occ = expand(events, day('2026-01-01'), day('2026-05-01'));
  const club = occ.filter((o) => o.title === 'Club').map((o) => new Date(o.start).toLocaleDateString('en-CA'));
  assert.deepEqual(club, ['2026-01-30', '2026-02-27', '2026-03-27']);
  // Months without a 31st are skipped, as the standard says
  const rent = occ.filter((o) => o.title === 'Rent').map((o) => o.day);
  assert.deepEqual(rent, ['2026-01-31', '2026-03-31']);
});

test('all-day events cover their days, ending before DTEND', () => {
  const { events } = parseICS(cal([
    'BEGIN:VEVENT', 'UID:h', 'SUMMARY:Victory Day', 'DTSTART;VALUE=DATE:20261216', 'DTEND;VALUE=DATE:20261218', 'END:VEVENT', '',
  ].join('\r\n')));
  const [o] = expand(events, day('2026-12-01'), day('2027-01-01'));
  assert.equal(o.allDay, true);
  assert.ok(onDay(o, '2026-12-16'));
  assert.ok(onDay(o, '2026-12-17'));
  assert.ok(!onDay(o, '2026-12-18'));
});

test('rejects text that is not a calendar', () => {
  assert.throws(() => parseICS('<html>Sign in</html>'), /not-ical/);
});
