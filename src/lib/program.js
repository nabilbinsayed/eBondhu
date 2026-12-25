// Degree programs: a bundled template (CUET CSE) or any program file in the
// same format. A program lists terms, their courses with credits, optional
// syllabus topics, and elective groups.
//
// Program file format (JSON):
// {
//   "format": "ebondhu-program", "version": 1,
//   "id": "my-uni-eee", "institution": "...", "name": "...", "short": "...",
//   "totalCredits": 160, "gradingScale": "bd-ugc",
//   "terms": [{ "key": "L1T1", "label": "Level 1 · Term I",
//               "courses": [{ "code": "EEE-101", "name": "...", "credits": 3,
//                             "kind": "theory" | "sessional",
//                             "topics": ["...", "..."], "elective": "group-id"? }] }],
//   "electives": { "group-id": { "label": "...", "courses": [ ...same as above ] } }
// }

import { save, saveMany, all } from './db.js';
import cuetCse from '../data/programs/cuet-cse.js';

export const BUNDLED = [cuetCse];

export function validateProgram(p) {
  if (!p || p.format !== 'ebondhu-program' || !Array.isArray(p.terms) || !p.terms.length) return false;
  return p.terms.every((t) => t.key && Array.isArray(t.courses) && t.courses.every((c) => c.name && Number(c.credits) >= 0));
}

export const PROFILE_ID = 'study';

/** The synced study profile: chosen program, current term, scale, target. */
export async function getProfile() {
  return (await all('profile')).find((p) => p.id === PROFILE_ID) || null;
}

/** Courses for the current term (all live courses when no program is set). */
export function currentCourses(subjects, profile, keepId) {
  return (subjects || []).filter((s) => !s.deleted && !s.archived && (
    s.id === keepId || !profile?.programId || !s.termKey || s.termKey === profile.currentTerm));
}

/** Whether GPA/CGPA tracking is explicitly enabled or implied by a program or graded courses. */
export function isGpaEnabled(profile, subjects = []) {
  if (profile?.trackGpa === true) return true;
  if (profile?.trackGpa === false && !profile?.programId) return false;
  if (profile?.programId) return true;
  return (subjects || []).some((s) => !s.deleted && !s.archived && (s.grade || (s.gradePoint != null && s.gradePoint !== '')));
}

export function findProgram(profile) {
  if (!profile?.programId) return null;
  return BUNDLED.find((p) => p.id === profile.programId) || profile.program || null;
}

const subjectFrom = (c, term, i) => ({
  name: c.name,
  code: c.code && !c.elective ? c.code : '',
  credits: Number(c.credits) || 0,
  kind: c.kind || 'theory',
  term: term.label,
  termKey: term.key,
  termOrder: i,
  topics: c.topics || [],
  elective: c.elective || null,
  gradePoint: null,
  grade: null,
  archived: false,
});

/**
 * Add a program's courses as subjects, up to and including the current term
 * when `includePast`, otherwise only the current term. Courses already added
 * (same term and code/name) are skipped, so it is safe to run again.
 */
export async function applyProgram(program, { currentTerm, includePast, scale }) {
  const existing = await all('subjects');
  const has = (term, c) => existing.some((s) => s.termKey === term.key && (s.name === c.name || (c.code && s.code === c.code)));
  const idx = program.terms.findIndex((t) => t.key === currentTerm);
  const fresh = [];
  for (const [i, term] of program.terms.entries()) {
    if (i > idx || (!includePast && i !== idx)) continue;
    for (const c of term.courses) if (!has(term, c)) fresh.push(subjectFrom(c, term, i));
  }
  await saveMany('subjects', fresh);
  const added = fresh.length;
  const prev = await getProfile();
  await save('profile', {
    ...(prev || {}),
    id: PROFILE_ID,
    programId: program.id,
    program: BUNDLED.some((p) => p.id === program.id) ? null : program,
    currentTerm,
    trackGpa: true,
    scale: scale ?? prev?.scale ?? program.gradingScale ?? 'bd-ugc',
  });
  return added;
}

/** Move to the next term: updates the profile and adds its courses. */
export async function nextTerm(program, profile) {
  const i = program.terms.findIndex((t) => t.key === profile.currentTerm);
  const next = program.terms[i + 1];
  if (!next) return null;
  await applyProgram(program, { currentTerm: next.key, includePast: false, scale: profile.scale });
  return next;
}

/** Swap an elective placeholder for the chosen course. */
export async function chooseElective(subject, course) {
  await save('subjects', {
    id: subject.id,
    name: course.name,
    code: course.code || '',
    credits: Number(course.credits) || subject.credits,
    topics: course.topics || [],
    electiveChoice: course.code || course.name,
  });
}

export async function forgetProgram() {
  const prev = await getProfile();
  if (prev) {
    await save('profile', {
      ...prev,
      id: PROFILE_ID,
      programId: null,
      program: null,
      currentTerm: null,
    });
  }
}

// ── Syllabus topic progress ─────────────────────────────────────

export const TOPIC_STATES = ['todo', 'studied', 'revised'];
// Progress is keyed by the topic's text, so topics can be added, removed or
// reordered without losing what was already marked.
const slug = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').trim();
export const topicId = (subjectId, title) => `${subjectId}:${slug(title)}`;

export async function cycleTopic(subjectId, title, current) {
  const next = TOPIC_STATES[(TOPIC_STATES.indexOf(current || 'todo') + 1) % TOPIC_STATES.length];
  await save('topics', { id: topicId(subjectId, title), subjectId, status: next });
}

/** Coverage of a subject's topics: share studied or better, and share revised. */
export function coverage(subject, topicRows) {
  const n = subject.topics?.length || 0;
  if (!n) return null;
  let studied = 0, revised = 0;
  for (const title of subject.topics) {
    const st = topicRows.get(topicId(subject.id, title));
    if (st === 'studied' || st === 'revised') studied++;
    if (st === 'revised') revised++;
  }
  return { total: n, studied, revised, pct: (studied + revised) / (2 * n) };
}

export const topicMap = (rows) => new Map(rows.map((r) => [r.id, r.status]));
