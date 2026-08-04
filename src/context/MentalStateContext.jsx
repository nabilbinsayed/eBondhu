// MentalStateContext: a derived store that polls /api/assessments on focus
// and exposes currentMood, weeklyAvg, trend, daysSinceLastCrisis, a short
// follow-up suggestion, and the latest adaptive-check-in recommendation. The
// Mascot, Dashboard, and CrisisModal read from this so the app feels
// coherent and reactive.

import { createContext, useContext, useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { api, getToken } from '../services/api';
import {
  getCategory,
  computeTrend,
  getFollowupSuggestion,
  isCrisisCategory
} from '../utils/assessment';

const MentalStateContext = createContext(null);

const EMPTY = {
  loading: true,
  history: [],
  currentMood: null,        // { score, category, date } | null
  weeklyAvg: null,
  trend: 'steady',
  crisisCount30d: 0,
  daysSinceLastCrisis: null,
  suggestion: '',
  recommendation: null,     // { route, copy } from the question engine, or null
  wellnessState: null       // { score, state, label, drivers } from /api/state, or null
};

export function MentalStateProvider({ children }) {
  const [state, setState] = useState(EMPTY);
  const reqIdRef = useRef(0);

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setState(s => ({ ...s, loading: false }));
      return;
    }
    const currentReqId = ++reqIdRef.current;
    try {
      // Fan-out the three independent reads so the dashboard paints quickly.
      // The check-in call is best-effort: if the user has no profile yet, the
      // server still returns `{ done: true }` so we just won't get a rec.
      // /api/state is also best-effort: it returns null state until the user
      // has enough history for the inference engine to score them.
      const [assessments, nextCheckin, inferredState] = await Promise.allSettled([
        api.get('/api/assessments'),
        api.get('/api/checkins/next'),
        api.get('/api/state')
      ]);

      if (currentReqId !== reqIdRef.current) return;

      const list = assessments.status === 'fulfilled' ? (assessments.value || []) : [];
      const history = list.slice().sort(
        (a, b) => new Date(b.date) - new Date(a.date)
      );

      const currentMood = history[0]
        ? {
            score: history[0].score,
            category: history[0].category,
            date: history[0].date
          }
        : null;

      const weekCutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const lastWeek = history.filter(a => new Date(a.date).getTime() >= weekCutoff);
      const weeklyAvg = lastWeek.length
        ? Math.round(lastWeek.reduce((s, a) => s + a.score, 0) / lastWeek.length)
        : null;

      const trend = computeTrend(history);

      const crisisEvents = history.filter(a => isCrisisCategory(a.category));
      const lastCrisis = crisisEvents[0];
      const daysSinceLastCrisis = lastCrisis
        ? Math.floor((Date.now() - new Date(lastCrisis.date).getTime()) / (24 * 60 * 60 * 1000))
        : null;
      const crisisCount30d = crisisEvents.filter(
        a => Date.now() - new Date(a.date).getTime() <= 30 * 24 * 60 * 60 * 1000
      ).length;

      // Pull the engine's most recent recommendation. We only treat it as
      // "active" when the daily cap is hit OR no question is pending — i.e.
      // the user already has today's check-ins out of the way and we're
      // pointing them at a feature, not interrupting them mid-flow.
      let recommendation = null;
      if (nextCheckin.status === 'fulfilled' && nextCheckin.value) {
        const nc = nextCheckin.value;
        if (nc.done && nc.recommendation) recommendation = nc.recommendation;
      }

      // Pull the inference engine's daily state (score + label + drivers).
      // The endpoint returns `{ state: null, ... }` for fresh users; treat
      // any fulfilled-with-shape response as the source of truth.
      const wellnessState =
        inferredState.status === 'fulfilled' && inferredState.value && inferredState.value.state
          ? inferredState.value
          : null;

      const suggestion = currentMood
        ? getFollowupSuggestion(currentMood.category, trend, recommendation)
        : "When you're ready, tell me how today is going. I'll remember and adjust.";

      setState({
        loading: false,
        history,
        currentMood,
        weeklyAvg,
        trend,
        crisisCount30d,
        daysSinceLastCrisis,
        suggestion,
        recommendation,
        wellnessState
      });
    } catch {
      if (currentReqId !== reqIdRef.current) return;
      setState(s => ({ ...s, loading: false }));
    }
  }, []);

  // Refresh on mount + on window focus (cheap signal that the user is back).
  // The initial refresh() is intentional: we want to load the latest mental
  // state as soon as the provider mounts, not lazily on first consumer.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh]);

  const value = useMemo(() => ({ ...state, refresh, getCategory }), [state, refresh]);

  return (
    <MentalStateContext.Provider value={value}>
      {children}
    </MentalStateContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useMentalState() {
  const ctx = useContext(MentalStateContext);
  if (!ctx) throw new Error('useMentalState must be used inside MentalStateProvider');
  return ctx;
}