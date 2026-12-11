// Pure tuition tracking math: class cycles, fee status, due tracking, earnings.

import { today, weekday } from './dates.js';

export function batchClasses(batchId, classes) {
  return (classes || [])
    .filter((c) => !c.deleted && c.batchId === batchId)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || 0) - (b.createdAt || 0));
}

export function batchPayments(batchId, payments) {
  return (payments || [])
    .filter((p) => !p.deleted && p.batchId === batchId)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || 0) - (b.createdAt || 0));
}

/**
 * Compute cycle progress, fees due, and total earned for one tuition batch.
 * Supports:
 *  - billingMode === 'classes': every `classesPerCycle` (default 12) taken classes = 1 billable cycle.
 *  - billingMode === 'monthly': calendar months (YYYY-MM) with >=1 class are billable.
 */
export function batchSummary(batch, classes = [], payments = [], refDate = today()) {
  const fee = Math.max(0, Number(batch.fee) || 0);
  const cls = batchClasses(batch.id, classes);
  const taken = cls.filter((c) => c.status !== 'missed');
  const pays = batchPayments(batch.id, payments);
  const totalEarned = pays.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const lastClassDate = taken.length ? taken[taken.length - 1].date : null;

  if (batch.billingMode === 'monthly') {
    const curMonth = refDate.slice(0, 7);
    const months = new Set(taken.map((c) => c.date.slice(0, 7)));
    const paidByMonth = new Map();
    for (const p of pays) {
      const mk = String(p.cycle || p.date.slice(0, 7));
      paidByMonth.set(mk, (paidByMonth.get(mk) || 0) + (Number(p.amount) || 0));
    }
    const dueCycles = [];
    for (const mk of [...months].sort()) {
      const paid = paidByMonth.get(mk) || 0;
      if (fee > 0 && paid < fee) dueCycles.push({ cycle: mk, paid, fee, due: fee - paid });
    }
    const classesThisMonth = taken.filter((c) => c.date.slice(0, 7) === curMonth).length;
    const paidThisMonth = paidByMonth.get(curMonth) || 0;
    return {
      billingMode: 'monthly',
      currentCycle: curMonth,
      classesInCycle: classesThisMonth,
      classesPerCycle: null,
      remainingClasses: null,
      completedCycles: months.size,
      totalClasses: taken.length,
      dueCycles,
      totalDue: dueCycles.reduce((s, d) => s + d.due, 0),
      totalEarned,
      paidThisCycle: paidThisMonth,
      lastClassDate,
    };
  }

  // 'classes' mode (standard 12-class / 16-class cycle)
  const perCycle = Math.max(1, Math.round(Number(batch.classesPerCycle) || 12));
  const totalClasses = taken.length;
  const completedCycles = Math.floor(totalClasses / perCycle);
  const remainder = totalClasses % perCycle;
  const currentCycle = completedCycles + 1;
  const classesInCycle = remainder;
  const remainingClasses = perCycle - remainder;

  // Group payments by numeric cycle (1, 2, 3...)
  const paidByCycle = new Map();
  for (const p of pays) {
    const cyc = Number(p.cycle) || 1;
    paidByCycle.set(cyc, (paidByCycle.get(cyc) || 0) + (Number(p.amount) || 0));
  }

  const dueCycles = [];
  for (let cyc = 1; cyc <= completedCycles; cyc++) {
    const paid = paidByCycle.get(cyc) || 0;
    if (fee > 0 && paid < fee) dueCycles.push({ cycle: cyc, paid, fee, due: fee - paid });
  }

  return {
    billingMode: 'classes',
    currentCycle,
    classesInCycle,
    classesPerCycle: perCycle,
    remainingClasses,
    completedCycles,
    totalClasses,
    dueCycles,
    totalDue: dueCycles.reduce((s, d) => s + d.due, 0),
    totalEarned,
    paidThisCycle: paidByCycle.get(currentCycle) || 0,
    lastClassDate,
  };
}

/** Return active batches scheduled on `dateKey` along with today's class record if logged. */
export function todaysBatches(batches = [], classes = [], dateKey = today()) {
  const dow = weekday(dateKey);
  const active = batches
    .filter((b) => !b.deleted && !b.archived)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  return active
    .filter((b) => Array.isArray(b.days) && b.days.includes(dow))
    .map((b) => {
      const log = classes.find((c) => !c.deleted && c.batchId === b.id && c.date === dateKey && c.status !== 'missed') || null;
      return { batch: b, log };
    });
}

/** Aggregate monthly classes, monthly earnings, and total pending dues across all batches. */
export function tuitionOverview(batches = [], classes = [], payments = [], refDate = today()) {
  const monthKey = refDate.slice(0, 7);
  const liveBatches = batches.filter((b) => !b.deleted);
  const monthClasses = (classes || []).filter((c) => !c.deleted && c.status !== 'missed' && c.date?.startsWith(monthKey)).length;
  const monthEarned = (payments || [])
    .filter((p) => !p.deleted && p.date?.startsWith(monthKey))
    .reduce((s, p) => s + (Number(p.amount) || 0), 0);
  let totalDue = 0;
  let dueBatchCount = 0;
  for (const b of liveBatches) {
    const sum = batchSummary(b, classes, payments, refDate);
    totalDue += sum.totalDue;
    if (sum.totalDue > 0) dueBatchCount++;
  }
  return {
    activeBatches: liveBatches.filter((b) => !b.archived).length,
    monthClasses,
    monthEarned,
    totalDue,
    dueBatchCount,
  };
}
