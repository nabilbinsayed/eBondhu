import { lazy, useMemo } from 'react';
import {
  GraduationCap, BriefcaseBusiness, MoonStar, Dumbbell, Target, NotebookPen,
} from 'lucide-react';
import { PROFILE_ID } from '../lib/program.js';
import { resolveEnabledModules, toggleModule, setEnabledModules } from '../lib/modules.js';
import { useRows } from '../components/ui.jsx';

export const MODULES = [
  {
    id: 'study',
    name: 'Study',
    desc: 'Courses, syllabus checklists, deadlines, marks and GPA',
    icon: GraduationCap,
    to: '/study',
    navOrder: 10,
    collections: ['subjects', 'tasks', 'marks', 'topics'],
    Page: lazy(() => import('../pages/Study.jsx')),
  },
  {
    id: 'tuition',
    name: 'Tuition',
    desc: 'Students, class cycles, fee status and monthly earnings',
    icon: BriefcaseBusiness,
    to: '/tuition',
    navOrder: 20,
    collections: ['tuition_batches', 'tuition_classes', 'tuition_payments'],
    Page: lazy(() => import('../pages/Tuition.jsx')),
  },
  {
    id: 'salat',
    name: 'Salat',
    desc: 'Five daily waqts, Jama’at or Qaza, and offline prayer times',
    icon: MoonStar,
    to: '/salat',
    navOrder: 30,
    collections: ['salat_logs'],
    Page: lazy(() => import('../pages/Salat.jsx')),
  },
  {
    id: 'workout',
    name: 'Workout',
    desc: 'Routines, sets, reps, weight and rest timer',
    icon: Dumbbell,
    to: '/workout',
    navOrder: 40,
    collections: ['workout_routines', 'workout_logs'],
    Page: lazy(() => import('../pages/Workout.jsx')),
  },
  {
    id: 'goals',
    name: 'Goals',
    desc: 'Longer targets fed manually, from trackers, or from focus time',
    icon: Target,
    to: '/goals',
    navOrder: 50,
    collections: ['goals'],
    Page: lazy(() => import('../pages/Goals.jsx')),
  },
  {
    id: 'journal',
    name: 'Journal',
    desc: 'Private daily notes with three good things',
    icon: NotebookPen,
    to: '/journal',
    navOrder: 60,
    collections: ['journal'],
    Page: lazy(() => import('../pages/Journal.jsx')),
  },
];

export const MODULE_MAP = Object.fromEntries(MODULES.map((m) => [m.id, m]));

export function useEnabledModules() {
  const profiles = useRows('profile');
  const profile = useMemo(
    () => (profiles || []).find((x) => x.id === PROFILE_ID) || null,
    [profiles],
  );
  const modules = useMemo(() => resolveEnabledModules(profile), [profile]);
  return {
    ready: profiles !== null,
    profile,
    modules,
    enabledDefs: useMemo(
      () => MODULES.filter((m) => modules.includes(m.id)).sort((a, b) => a.navOrder - b.navOrder),
      [modules],
    ),
    has: (id) => modules.includes(id),
    toggle: (id, enabled) => toggleModule(modules, id, enabled),
    setAll: setEnabledModules,
  };
}
