// Client-side export helpers for the Insights page. The CSV path is zero-dep;
// PDF uses jsPDF so we get a real document the user can share with a counselor.

import { jsPDF } from 'jspdf';

// Flatten the insights summary into a single CSV sheet keyed by day.
export function downloadInsightsCsv(summary) {
  const rows = [['date', 'score', 'mood_category', 'journal_count', 'gratitude_count', 'goal_completed', 'checkin_min']];

  const dayMap = new Map();
  const bump = (date, key, value) => {
    if (!dayMap.has(date)) dayMap.set(date, {});
    const obj = dayMap.get(date);
    obj[key] = (obj[key] || 0) + (value || 0);
  };

  (summary.moodTimeline || []).forEach(m => bump(m.date, 'score', m.score));
  // We don't have per-day category breakdown in the summary, but moodTimeline
  // already carries daily aggregates; leaving the column zeroed is fine.
  (summary.checkins?.heatmap ? Object.entries(summary.checkins.heatmap) : [])
    .forEach(([date, value]) => bump(date, 'checkin_min', value));

  // For journal / gratitude we only have totals, so attribute them to today.
  const today = new Date().toISOString().slice(0, 10);
  if (summary.journal?.total) bump(today, 'journal_count', summary.journal.total);
  if (summary.gratitude?.total) bump(today, 'gratitude_count', summary.gratitude.total);
  if (summary.goals?.completed) bump(today, 'goal_completed', summary.goals.completed);

  // Emit rows sorted by date ascending.
  Array.from(dayMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .forEach(([date, obj]) => {
      rows.push([
        date,
        obj.score ?? '',
        obj.mood_category ?? '',
        obj.journal_count ?? '',
        obj.gratitude_count ?? '',
        obj.goal_completed ?? '',
        obj.checkin_min ?? ''
      ]);
    });

  const csv = rows.map(r => r.map(cell => {
    const s = String(cell ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(',')).join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, `ebondhu-insights-${today}.csv`);
  URL.revokeObjectURL(url);
}

// Build a small PDF report from the summary. Single-page, vector-y mood line
// drawn with lineTo, plus a card list of insight copy. We keep colors sober so
// it prints cleanly on a B&W printer too.
export function downloadInsightsPdf(summary) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 40;
  let y = margin;

  // Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('eBondhu — Insights Report', margin, y);
  y += 22;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(120);
  doc.text(`Generated ${new Date(summary.generatedAt || Date.now()).toLocaleString()}`, margin, y);
  y += 18;

  // Hero stats
  doc.setTextColor(20);
  doc.setFontSize(11);
  const stats = [
    `Current score: ${summary.current?.score ?? '—'} / 20 (${summary.current?.category ?? '—'})`,
    `7-day average: ${summary.current?.weeklyAvg ?? '—'}`,
    `Assessment days: ${summary.totals?.assessmentDays ?? 0}`,
    `Journal entries: ${summary.totals?.journalEntries ?? 0}`,
    `Gratitude entries: ${summary.totals?.gratitudeEntries ?? 0}`,
    `Goals: ${summary.goals?.completed ?? 0} / ${summary.goals?.total ?? 0} completed`
  ];
  stats.forEach(s => { doc.text(s, margin, y); y += 14; });
  y += 8;

  // Mood line chart (drawn into the PDF).
  const tl = summary.moodTimeline || [];
  if (tl.length > 1) {
    doc.setFont('helvetica', 'bold');
    doc.text('Mood over time', margin, y);
    y += 6;
    const chartW = pageW - margin * 2;
    const chartH = 120;
    const chartTop = y + 8;
    const chartBottom = chartTop + chartH;
    // Frame
    doc.setDrawColor(220);
    doc.rect(margin, chartTop, chartW, chartH);
    // Axis labels
    doc.setFontSize(8);
    doc.setTextColor(140);
    doc.text('20', margin - 12, chartTop + 6);
    doc.text('0',  margin - 6,  chartBottom + 2);
    // Line
    const max = 20, min = 0;
    const stepX = tl.length > 1 ? chartW / (tl.length - 1) : 0;
    doc.setDrawColor(99, 102, 241);
    doc.setLineWidth(1.4);
    tl.forEach((point, i) => {
      const x = margin + i * stepX;
      const ratio = (point.score - min) / (max - min);
      const yy = chartBottom - ratio * chartH;
      if (i === 0) doc.line(x, yy, x, yy);
      else {
        const prevX = margin + (i - 1) * stepX;
        const prevY = chartBottom - ((tl[i - 1].score - min) / (max - min)) * chartH;
        doc.line(prevX, prevY, x, yy);
      }
    });
    doc.setTextColor(20);
    doc.setFont('helvetica', 'normal');
    y = chartBottom + 18;
  }

  // Insight cards
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Personalised insights', margin, y);
  y += 14;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  (summary.insightCards || []).forEach(card => {
    const head = `${card.icon || '•'}  ${card.title}`;
    doc.setFont('helvetica', 'bold');
    doc.text(head, margin, y);
    y += 14;
    doc.setFont('helvetica', 'normal');
    const wrapped = doc.splitTextToSize(card.body, pageW - margin * 2);
    wrapped.forEach(line => { doc.text(line, margin, y); y += 13; });
    y += 6;
    if (y > doc.internal.pageSize.getHeight() - margin) {
      doc.addPage();
      y = margin;
    }
  });

  doc.save(`ebondhu-insights-${new Date().toISOString().slice(0, 10)}.pdf`);
}

function triggerDownload(url, filename) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}