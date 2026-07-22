// Server-side helpers that turn a user's records into export-ready rows.
// The browser-side PDF path reuses src/utils/exportReport.js; CSV lives here
// so we can stream large exports without re-implementing the math.

function toCsvCell(value) {
  if (value === null || value === undefined) return '';
  const s = String(value);
  // Escape quotes and wrap if the cell contains a comma, quote, or newline.
  if (/[",\n\r]/.test(s)) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

function toCsv(rows, headers) {
  const lines = [headers.map(toCsvCell).join(',')];
  rows.forEach(r => lines.push(headers.map(h => toCsvCell(r[h])).join(',')));
  return lines.join('\n');
}

// Flatten the records we want in the export into rows the user can drop
// into a spreadsheet. One row per (date, source) so days are aligned.
function buildExportRows({ assessments = [], daily = [], checkins = [], ema = [], scales = [], journals = [] }) {
  const byDate = new Map();

  function ensure(day) {
    if (!byDate.has(day)) {
      byDate.set(day, {
        date: day,
        mood_score: '',
        category: '',
        tasks_completed: '',
        focus_minutes: '',
        meditation_minutes: '',
        journal_written: '',
        gratitude_written: '',
        checkin_count: '',
        ema_count: '',
        ema_avg: '',
        scale_phq9: '',
        scale_gad7: '',
        scale_pss: ''
      });
    }
    return byDate.get(day);
  }

  assessments.forEach(a => {
    const day = (a.date || '').slice(0, 10);
    if (!day) return;
    const row = ensure(day);
    row.mood_score = a.score;
    row.category = a.category;
  });

  daily.forEach(d => {
    const row = ensure((d.date || '').slice(0, 10));
    row.tasks_completed = d.tasks_completed;
    row.focus_minutes = d.focus_minutes;
    row.meditation_minutes = d.meditation_minutes;
    row.journal_written = d.journal_written ? 1 : 0;
    row.gratitude_written = d.gratitude_written ? 1 : 0;
    row.checkin_count = d.checkin_count;
    row.ema_count = d.ema_count;
  });

  // EMAs — collapse to count + average per day.
  const emaByDay = {};
  ema.forEach(r => {
    const day = (r.created_at || '').slice(0, 10);
    if (!day) return;
    if (!emaByDay[day]) emaByDay[day] = { n: 0, sum: 0 };
    if (Number.isFinite(r.value)) {
      emaByDay[day].n += 1;
      emaByDay[day].sum += r.value;
    }
  });
  Object.entries(emaByDay).forEach(([day, v]) => {
    const row = ensure(day);
    row.ema_avg = v.n ? Math.round((v.sum / v.n) * 100) / 100 : '';
  });

  // Clinical scales.
  scales.forEach(s => {
    const day = (s.week_start || '').slice(0, 10);
    if (!day) return;
    const row = ensure(day);
    if (s.scale_key === 'PHQ9') row.scale_phq9 = s.total;
    else if (s.scale_key === 'GAD7') row.scale_gad7 = s.total;
    else if (s.scale_key === 'PSS') row.scale_pss = s.total;
  });

  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

const HEADERS = [
  'date', 'mood_score', 'category',
  'tasks_completed', 'focus_minutes', 'meditation_minutes',
  'journal_written', 'gratitude_written',
  'checkin_count', 'ema_count', 'ema_avg',
  'scale_phq9', 'scale_gad7', 'scale_pss'
];

function renderCsvExport(records) {
  return toCsv(records, HEADERS);
}

module.exports = { renderCsvExport, buildExportRows, HEADERS };