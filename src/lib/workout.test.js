import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lastExercisePerformance, sessionVolume, personalRecords, workoutPeriodStats } from './workout.js';

const LOGS = [
  {
    id: 'w1',
    date: '2026-12-08',
    durationMin: 45,
    exercises: [
      { name: 'Bench Press', kind: 'weight', sets: [{ reps: 8, weight: 50, done: true }, { reps: 8, weight: 50, done: true }] },
      { name: 'Push-ups', kind: 'reps', sets: [{ reps: 20, done: true }, { reps: 15, done: false }] },
    ],
  },
  {
    id: 'w2',
    date: '2026-12-10',
    durationMin: 50,
    exercises: [
      { name: 'Bench Press', kind: 'weight', sets: [{ reps: 8, weight: 55, done: true }, { reps: 6, weight: 55, done: true }] },
    ],
  },
];

test('lastExercisePerformance returns most recent completed sets', () => {
  const last = lastExercisePerformance(LOGS, 'bench press');
  assert.equal(last.date, '2026-12-10');
  assert.equal(last.sets.length, 2);
  assert.equal(last.sets[0].weight, 55);
});

test('sessionVolume and personalRecords ignore unfinished sets', () => {
  const vol = sessionVolume(LOGS[0]);
  assert.equal(vol.totalSets, 3);
  assert.equal(vol.totalReps, 36);
  assert.equal(vol.totalWeightKg, 800);

  const prs = personalRecords(LOGS);
  assert.equal(prs[0].name, 'Bench Press');
  assert.equal(prs[0].maxWeight, 55);

  const p = workoutPeriodStats(LOGS, '2026-12-01', '2026-12-11');
  assert.equal(p.sessions, 2);
  assert.equal(p.totalMin, 95);
});
