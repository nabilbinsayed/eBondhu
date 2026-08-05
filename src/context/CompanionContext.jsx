/**
 * CompanionContext — derived companion state.
 *
 * This context never fetches data. It reads from AuthContext and
 * MentalStateContext and computes everything the companion needs:
 * its name, current mood, energy level, glow color, animation class,
 * and a ready-to-use greeting string.
 *
 * Add <CompanionProvider> inside MentalStateProvider in App.jsx.
 */

import { createContext, useContext, useMemo } from 'react';
import { useAuth } from './AuthContext';
import { useMentalState } from './MentalStateContext';
import { getCompanionGreeting } from '../utils/companionDialogue';

// ─── Types (JSDoc, no TS required) ──────────────────────────────────────────
/**
 * @typedef {'happy'|'content'|'neutral'|'concerned'|'worried'} CompanionMood
 * @typedef {'energetic'|'calm'|'sleepy'} CompanionEnergy
 */

// ─── Mood derivation ─────────────────────────────────────────────────────────

function deriveMood(category) {
  switch (category) {
    case 'Thriving':        return 'happy';
    case 'Doing Well':      return 'content';
    case 'Managing':        return 'neutral';
    case 'Needs Attention': return 'concerned';
    case 'Critical':        return 'worried';
    default:                return 'neutral';
  }
}

function deriveEnergy(hour) {
  if (hour >= 6 && hour < 10) return 'energetic';
  if (hour >= 22 || hour < 5) return 'sleepy';
  return 'calm';
}

function deriveAccentColor(mood) {
  const map = {
    happy:     'var(--color-thriving,    #10b981)',
    content:   'var(--color-doing-well,  #0d9488)',
    neutral:   'var(--primary-400,       #2dd4bf)',
    concerned: 'var(--color-attention,   #f59e0b)',
    worried:   'var(--color-critical,    #ef4444)',
  };
  return map[mood] || map.neutral;
}

function deriveIdleAnimation(energy, mood) {
  if (energy === 'sleepy') return 'companion-anim-sleep';
  if (mood === 'happy')    return 'companion-anim-bounce';
  return 'companion-anim-breathe';
}

// ─── Context ─────────────────────────────────────────────────────────────────

const CompanionContext = createContext(null);

export function CompanionProvider({ children }) {
  const { user } = useAuth();
  const mental   = useMentalState();

  const value = useMemo(() => {
    const hour        = new Date().getHours();
    const name        = (user?.mascot_name?.trim()) || 'Bondhu';
    const mood        = deriveMood(mental.currentMood?.category);
    const energy      = deriveEnergy(hour);
    const accentColor = deriveAccentColor(mood);
    const idleAnim    = deriveIdleAnimation(energy, mood);

    const greeting = getCompanionGreeting(
      name,
      hour,
      mental.currentMood?.category,
      mental.trend
    );

    return {
      name,
      mood,
      energy,
      accentColor,
      idleAnim,
      greeting,
      // Pass-through for convenience
      suggestion:    mental.suggestion,
      recommendation: mental.recommendation,
      currentMood:   mental.currentMood,
      trend:         mental.trend,
    };
  }, [user, mental]);

  return (
    <CompanionContext.Provider value={value}>
      {children}
    </CompanionContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCompanion() {
  const ctx = useContext(CompanionContext);
  if (!ctx) throw new Error('useCompanion must be used inside CompanionProvider');
  return ctx;
}
