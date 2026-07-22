// usePostCoreAction — a tiny hook the core loop pages call after a
// "completed action" (Pomodoro done, meditation done, goal complete, journal
// write). It pings the server to ask whether a profile question should be
// asked and whether an EMA prompt should fire. The hook returns the two
// controllers the page renders, and the page decides which (if any) to show
// (modal order: profiling first, then EMA — never both at once).

import { useCallback, useState } from 'react';
import { api } from '../services/api';

// Trigger event types we ask the EMA engine about. Keep in sync with
// server/lib/ema.js (TRIGGER_EVENTS).
export const CORE_TRIGGER_EVENTS = [
  'pomodoro_complete',
  'meditation_complete',
  'goal_complete',
  'journal_create'
];

export function usePostCoreAction() {
  const [profileQuestion, setProfileQuestion] = useState(null);
  const [profileMeta, setProfileMeta] = useState({ totalAnswered: 0, totalAvailable: 0 });
  const [emaPrompt, setEmaPrompt] = useState(null);

  const closeProfile = useCallback(() => setProfileQuestion(null), []);
  const closeEma = useCallback(() => setEmaPrompt(null), []);

  const onActionComplete = useCallback(async (triggerEventType) => {
    // Only call the EMA engine if the trigger is one we care about.
    const eligible = CORE_TRIGGER_EVENTS.includes(triggerEventType);
    if (!eligible) {
      // Always poll the profiling queue — it gates itself internally.
      try {
        const q = await api.get('/api/profile/queue');
        if (q && q.question) {
          setProfileMeta({ totalAnswered: q.totalAnswered, totalAvailable: q.totalAvailable });
          setProfileQuestion(q.question);
        }
      } catch (err) { console.error('Failed to log crisis:', err); }
      return;
    }

    // Profile first, EMA second. We always ask the queue (cheap) so the
    // user never feels pinged twice in a row; if there's no question, we
    // ask the EMA engine. If the EMA engine says no, both stay silent.
    try {
      const [queue, emaVerdict] = await Promise.all([
        api.get('/api/profile/queue').catch(() => null),
        api.post('/api/ema/should-fire', { triggerEventType }).catch(() => null)
      ]);
      if (queue && queue.question) {
        setProfileMeta({ totalAnswered: queue.totalAnswered, totalAvailable: queue.totalAvailable });
        setProfileQuestion(queue.question);
        return;
      }
      if (emaVerdict && emaVerdict.shouldFire && emaVerdict.prompt) {
        setEmaPrompt({
          prompt: emaVerdict.prompt,
          triggerEventType,
          triggerEventId: emaVerdict.lastEventId || null
        });
      }
    } catch (err) { console.error('Failed to log crisis:', err); }
  }, []);

  const submitProfileAnswer = useCallback(async (qKey, value) => {
    try {
      await api.post('/api/profile/queue/answer', { qKey, value });
    } catch { /* swallow; UI already moved on */ }
    setProfileQuestion(null);
  }, []);

  const submitEma = useCallback(async ({ value, skipped }) => {
    if (!emaPrompt) return;
    try {
      await api.post('/api/ema', {
        triggerEventType: emaPrompt.triggerEventType,
        triggerEventId: emaPrompt.triggerEventId,
        prompt: emaPrompt.prompt,
        value,
        skipped: !!skipped
      });
    } catch { /* swallow */ }
    setEmaPrompt(null);
  }, [emaPrompt]);

  return {
    profileQuestion,
    profileMeta,
    emaPrompt,
    closeProfile,
    closeEma,
    onActionComplete,
    submitProfileAnswer,
    submitEma
  };
}
