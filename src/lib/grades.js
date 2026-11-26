// Grading scales, GPA/CGPA, and the "what do I need" planner.

/** Common scale at Bangladeshi public universities (UGC uniform grading). */
export const SCALES = {
  'bd-ugc': {
    name: 'Bangladesh 4.00 (A+ to F)',
    grades: [
      { letter: 'A+', min: 80, gp: 4.0 },
      { letter: 'A', min: 75, gp: 3.75 },
      { letter: 'A-', min: 70, gp: 3.5 },
      { letter: 'B+', min: 65, gp: 3.25 },
      { letter: 'B', min: 60, gp: 3.0 },
      { letter: 'B-', min: 55, gp: 2.75 },
      { letter: 'C+', min: 50, gp: 2.5 },
      { letter: 'C', min: 45, gp: 2.25 },
      { letter: 'D', min: 40, gp: 2.0 },
      { letter: 'F', min: 0, gp: 0 },
    ],
  },
};

export const scaleOf = (key) => SCALES[key] || null;

export function letterToGp(scaleKey, letter) {
  return scaleOf(scaleKey)?.grades.find((g) => g.letter === letter)?.gp ?? null;
}

export function gradeForPercent(scaleKey, pct) {
  const s = scaleOf(scaleKey);
  if (!s || pct == null || Number.isNaN(pct)) return null;
  return s.grades.find((g) => pct >= g.min) || null;
}

/** Grade point of a subject: explicit point, or from its letter on the scale. */
export function gpOf(subject, scaleKey) {
  if (subject.gradePoint != null && subject.gradePoint !== '') return Number(subject.gradePoint);
  if (subject.grade) return letterToGp(scaleKey, subject.grade);
  return null;
}

/**
 * GPA over graded subjects. F counts in the GPA (as 0) but not in earned
 * credits, which is how most Bangladeshi universities report it until a
 * course is retaken.
 */
export function gpaOf(subjects, scaleKey) {
  let pts = 0, cr = 0, earned = 0;
  for (const s of subjects) {
    const gp = gpOf(s, scaleKey);
    const c = Number(s.credits) || 0;
    if (gp == null || !c) continue;
    pts += gp * c; cr += c;
    if (gp > 0) earned += c;
  }
  return cr ? { value: pts / cr, credits: cr, earned } : null;
}

/** Group subjects by term, ordered, each with its GPA. */
export function byTerm(subjects, scaleKey) {
  const groups = new Map();
  for (const s of subjects) {
    const key = s.termKey || s.term || '';
    if (!groups.has(key)) groups.set(key, { key, label: s.term || '', order: s.termOrder ?? 999, subjects: [] });
    groups.get(key).subjects.push(s);
  }
  return [...groups.values()]
    .sort((a, b) => a.order - b.order || a.label.localeCompare(b.label))
    .map((g) => ({ ...g, gpa: gpaOf(g.subjects, scaleKey), credits: g.subjects.reduce((a, s) => a + (Number(s.credits) || 0), 0) }));
}

/**
 * Average grade point needed on the remaining credits to reach a target
 * CGPA. Returns null when it can't be worked out.
 */
export function neededFor(target, current, remainingCredits) {
  if (!remainingCredits || remainingCredits <= 0) return null;
  const doneCr = current?.credits || 0;
  const donePts = (current?.value || 0) * doneCr;
  return (target * (doneCr + remainingCredits) - donePts) / remainingCredits;
}
