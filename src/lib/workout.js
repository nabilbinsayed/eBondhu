// Pure workout tracker helpers: presets, last-session lookup, volume, and PRs.

import { today, weekday } from './dates.js';

export const WORKOUT_PRESETS = [
  {
    key: 'home',
    name: 'Home Bodyweight',
    days: [6, 1, 3],
    exercises: [
      { name: 'Push-ups', kind: 'reps', targetSets: 3, targetReps: 15, restSec: 60 },
      { name: 'Bodyweight Squats', kind: 'reps', targetSets: 3, targetReps: 20, restSec: 60 },
      { name: 'Plank', kind: 'duration', targetSets: 3, targetSec: 45, restSec: 45 },
      { name: 'Lunges', kind: 'reps', targetSets: 3, targetReps: 12, restSec: 60 },
    ],
  },
  {
    key: 'push',
    name: 'Push Day',
    days: [6, 2],
    exercises: [
      { name: 'Bench Press', kind: 'weight', targetSets: 4, targetReps: 8, restSec: 90 },
      { name: 'Overhead Press', kind: 'weight', targetSets: 3, targetReps: 10, restSec: 90 },
      { name: 'Incline Dumbbell Press', kind: 'weight', targetSets: 3, targetReps: 10, restSec: 75 },
      { name: 'Tricep Dips', kind: 'reps', targetSets: 3, targetReps: 12, restSec: 60 },
    ],
  },
  {
    key: 'pull',
    name: 'Pull Day',
    days: [0, 3],
    exercises: [
      { name: 'Pull-ups', kind: 'reps', targetSets: 3, targetReps: 8, restSec: 90 },
      { name: 'Barbell Row', kind: 'weight', targetSets: 4, targetReps: 8, restSec: 90 },
      { name: 'Lat Pulldown', kind: 'weight', targetSets: 3, targetReps: 10, restSec: 75 },
      { name: 'Bicep Curls', kind: 'weight', targetSets: 3, targetReps: 12, restSec: 60 },
    ],
  },
  {
    key: 'legs',
    name: 'Leg Day',
    days: [1, 4],
    exercises: [
      { name: 'Squats', kind: 'weight', targetSets: 4, targetReps: 8, restSec: 120 },
      { name: 'Romanian Deadlift', kind: 'weight', targetSets: 3, targetReps: 10, restSec: 90 },
      { name: 'Leg Press', kind: 'weight', targetSets: 3, targetReps: 12, restSec: 90 },
      { name: 'Calf Raises', kind: 'reps', targetSets: 3, targetReps: 15, restSec: 45 },
    ],
  },
];

export function lastExercisePerformance(logs = [], exerciseName) {
  const target = String(exerciseName || '').trim().toLowerCase();
  if (!target) return null;
  const sorted = [...logs]
    .filter((l) => !l.deleted)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
  for (const log of sorted) {
    const ex = (log.exercises || []).find((e) => String(e.name || '').trim().toLowerCase() === target);
    if (ex && Array.isArray(ex.sets) && ex.sets.some((s) => s.done)) {
      return { date: log.date, sets: ex.sets.filter((s) => s.done), kind: ex.kind };
    }
  }
  return null;
}

export function sessionVolume(log) {
  let totalSets = 0;
  let totalReps = 0;
  let totalWeightKg = 0;
  let totalSec = 0;
  for (const ex of log?.exercises || []) {
    for (const s of ex.sets || []) {
      if (!s.done) continue;
      totalSets++;
      const reps = Number(s.reps) || 0;
      const weight = Number(s.weight) || 0;
      const sec = Number(s.sec) || 0;
      totalReps += reps;
      totalWeightKg += reps * weight;
      totalSec += sec;
    }
  }
  return { totalSets, totalReps, totalWeightKg: Math.round(totalWeightKg), totalSec };
}

export function personalRecords(logs = []) {
  const best = new Map();
  for (const log of logs) {
    if (log.deleted) continue;
    for (const ex of log.exercises || []) {
      const key = String(ex.name || '').trim();
      if (!key) continue;
      for (const s of ex.sets || []) {
        if (!s.done) continue;
        const cur = best.get(key) || { name: key, kind: ex.kind, maxWeight: 0, maxReps: 0, maxSec: 0, date: log.date };
        if (ex.kind === 'weight' && (Number(s.weight) || 0) > cur.maxWeight) {
          cur.maxWeight = Number(s.weight);
          cur.maxReps = Number(s.reps) || 0;
          cur.date = log.date;
        } else if (ex.kind === 'reps' && (Number(s.reps) || 0) > cur.maxReps) {
          cur.maxReps = Number(s.reps);
          cur.date = log.date;
        } else if (ex.kind === 'duration' && (Number(s.sec) || 0) > cur.maxSec) {
          cur.maxSec = Number(s.sec);
          cur.date = log.date;
        }
        best.set(key, cur);
      }
    }
  }
  return [...best.values()].sort((a, b) => b.maxWeight - a.maxWeight || b.maxReps - a.maxReps);
}

export function todaysRoutines(routines = [], logs = [], dateKey = today()) {
  const dow = weekday(dateKey);
  const live = routines
    .filter((r) => !r.deleted && !r.archived)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const scheduled = live.filter((r) => Array.isArray(r.days) && r.days.includes(dow));
  const list = scheduled.length ? scheduled : live.slice(0, 1);
  return list.map((r) => ({
    routine: r,
    scheduled: scheduled.includes(r),
    log: logs.find((l) => !l.deleted && l.date === dateKey && l.routineId === r.id) || null,
  }));
}

export function workoutPeriodStats(logs = [], from, to) {
  const inRange = logs.filter((l) => !l.deleted && l.date >= from && l.date <= to);
  let totalMin = 0;
  let totalSets = 0;
  let totalWeightKg = 0;
  for (const l of inRange) {
    totalMin += Number(l.durationMin) || 0;
    const v = sessionVolume(l);
    totalSets += v.totalSets;
    totalWeightKg += v.totalWeightKg;
  }
  return { sessions: inRange.length, totalMin, totalSets, totalWeightKg };
}
