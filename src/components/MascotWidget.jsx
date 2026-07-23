import { useState, useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useMentalState } from '../context/MentalStateContext';
import mascotImg from '../assets/bondhu_mascot.png';

const TIPS = [
  'Remember to drink a glass of water right now!',
  'Rest your eyes for 20 seconds by looking far away.',
  "A gratitude journal entry a day keeps the stress away!",
  "Don't worry about the past or future, focus on this single breath.",
  'A short 5-minute walk can clear your mind completely.',
  'Your worth is not defined by your productivity. Take a break.',
  'Remember to stretch! Pull your shoulders down and stretch your neck.',
  'You are doing your best, and that is more than enough.'
];

function pickByMood(mood, trend) {
  if (!mood) return null;
  const { category } = mood;
  if (category === 'Critical' || category === 'Needs Attention') {
    return trend === 'improving'
      ? "I can see brighter days forming. Keep going, I'm right here."
      : "Today feels heavy. Try the breathing exercise on the Meditation page, then write one sentence in your journal.";
  }
  if (category === 'Managing' || category === 'Doing Well') {
    return trend === 'declining'
      ? "You've been a bit off lately. A short Pomodoro might help you find your rhythm again."
      : "Steady is a kind of strong. Nice work staying with it.";
  }
  if (category === 'Thriving') {
    return "You're shining today. Pay it forward with a kind word to yourself in the journal.";
  }
  return null;
}

export function MascotWidget() {
  const [speech, setSpeech] = useState("Hi! I'm Bondhu, your wellbeing companion. I'm always here for you!");
  const location = useLocation();
  const { user } = useAuth();
  const mental = useMentalState();

  // Context-aware dialogue (route + mental state + time of day).
  // setSpeech in effect is intentional: the mascot's line is derived state from
  // (route, user, mental state) and should follow them as the user navigates.
   
  useEffect(() => {
    const path = location.pathname;
    let next = null;

    if (path === '/dashboard') {
      const hour = new Date().getHours();
      const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
      next = `${greeting}${user ? ', ' + user.name : ''}! How are you feeling today? Click me for a wellness tip.`;
    } else if (path === '/goals') {
      next = 'Break down big mountains into tiny steps. One task at a time, you have got this.';
    } else if (path === '/journal') {
      next = 'Write down your thoughts. Putting feelings into words helps clear the mind.';
    } else if (path === '/gratitude') {
      next = "Let's reflect on three positive things, no matter how small they seem.";
    } else if (path === '/pomodoro') {
      next = 'Focus on your task, and I will keep track of the timer. Focus hard, relax well.';
    } else if (path === '/meditation') {
      next = 'Inhale peace, exhale tension. Let us practice box breathing together.';
    }

    // If mental state is loaded, blend in a context-aware line
    const moodLine = pickByMood(mental.currentMood, mental.trend);
    if (mental.currentMood && moodLine) {
      next = moodLine;
    } else if (mental.suggestion && path === '/dashboard') {
      next = mental.suggestion;
    }

    if (next) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSpeech(next);
    }
  }, [location.pathname, user, mental.currentMood, mental.trend, mental.suggestion]);

  const handleMascotClick = () => {
    const randomTip = TIPS[Math.floor(Math.random() * TIPS.length)];
    setSpeech(randomTip);
  };

  const moodAccent = useMemo(() => {
    if (!mental.currentMood) return null;
    const map = {
      'Thriving': '#10b981',
      'Doing Well': '#34d399',
      'Managing': '#6366f1',
      'Needs Attention': '#f59e0b',
      'Critical': '#ef4444'
    };
    return map[mental.currentMood.category] || null;
  }, [mental.currentMood]);

  return (
    <div className="mascot-widget-container">
      {speech && (
        <button
          type="button"
          className="mascot-speech-bubble"
          onClick={() => setSpeech(null)}
          aria-label="Dismiss tip"
        >
          {speech}
        </button>
      )}
      <button
        type="button"
        className="mascot-img-wrapper"
        onClick={handleMascotClick}
        aria-label="Get a wellness tip from Bondhu"
        style={moodAccent ? { boxShadow: `0 0 0 3px ${moodAccent}55` } : undefined}
      >
        <img src={mascotImg} alt="Bondhu Mascot" className="mascot-img" />
      </button>
    </div>
  );
}
