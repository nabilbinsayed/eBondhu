import { test } from 'node:test';
import assert from 'node:assert/strict';
import { batchSummary, todaysBatches, tuitionOverview } from './tuition.js';

test('classes billing mode counts 12-class cycles, partial payments, and dues accurately', () => {
  const batch = { id: 'b1', name: 'Rafi', billingMode: 'classes', classesPerCycle: 12, fee: 6000, days: [6, 1, 3] };
  const classes = Array.from({ length: 14 }, (_, i) => ({
    id: `c${i}`,
    batchId: 'b1',
    date: `2026-11-${String(i + 1).padStart(2, '0')}`,
    status: 'done',
  }));
  // Add a missed class that shouldn't count toward the 12-class cycle
  classes.push({ id: 'cm', batchId: 'b1', date: '2026-11-20', status: 'missed' });

  const payments = [{ id: 'p1', batchId: 'b1', date: '2026-11-15', cycle: 1, amount: 4000 }];
  const sum = batchSummary(batch, classes, payments, '2026-11-25');

  assert.equal(sum.totalClasses, 14);
  assert.equal(sum.completedCycles, 1);
  assert.equal(sum.currentCycle, 2);
  assert.equal(sum.classesInCycle, 2);
  assert.equal(sum.remainingClasses, 10);
  assert.equal(sum.totalEarned, 4000);
  assert.equal(sum.totalDue, 2000);
  assert.equal(sum.dueCycles.length, 1);
  assert.equal(sum.dueCycles[0].cycle, 1);
});

test('monthly billing mode tracks calendar months and overview aggregates correctly', () => {
  const batch = { id: 'b2', name: 'Batch A', billingMode: 'monthly', fee: 5000, days: [0, 2, 4] };
  const classes = [
    { id: 'c1', batchId: 'b2', date: '2026-11-05', status: 'done' },
    { id: 'c2', batchId: 'b2', date: '2026-12-01', status: 'done' },
    { id: 'c3', batchId: 'b2', date: '2026-12-03', status: 'done' },
  ];
  const payments = [{ id: 'p1', batchId: 'b2', date: '2026-11-30', cycle: '2026-11', amount: 5000 }];

  const sum = batchSummary(batch, classes, payments, '2026-12-10');
  assert.equal(sum.classesInCycle, 2);
  assert.equal(sum.totalEarned, 5000);
  assert.equal(sum.totalDue, 5000); // December unpaid

  const ov = tuitionOverview([batch], classes, payments, '2026-12-10');
  assert.equal(ov.monthClasses, 2);
  assert.equal(ov.monthEarned, 0);
  assert.equal(ov.totalDue, 5000);
  assert.equal(ov.dueBatchCount, 1);
});

test('todaysBatches filters by weekday and attaches today log', () => {
  // 2026-12-11 is a Friday (5)
  const batches = [
    { id: 'b1', name: 'Fri Batch', days: [5], archived: false },
    { id: 'b2', name: 'Sat Batch', days: [6], archived: false },
  ];
  const classes = [{ id: 'c1', batchId: 'b1', date: '2026-12-11', status: 'done' }];
  const res = todaysBatches(batches, classes, '2026-12-11');
  assert.equal(res.length, 1);
  assert.equal(res[0].batch.id, 'b1');
  assert.ok(res[0].log);
});
