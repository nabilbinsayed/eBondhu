// Assessment utility: questions, scoring, categorisation, and follow-up copy.
// The 7-item set is intentionally casual to keep the feel of a friendly
// check-in, while still screening for low mood, low energy, isolation, and
// anxiety/rumination (loosely inspired by PHQ-2 / GAD-2).

export const ASSESSMENT_QUESTIONS = [
  { question: "How calm and relaxed have you felt today?",       label: "Calmness"    },
  { question: "How active and energetic did you feel today?",     label: "Energy"      },
  { question: "Have you felt satisfied with your achievements today?", label: "Satisfaction" },
  { question: "How connected did you feel to others today?",      label: "Connection"  }
];

// Each question is answered on a 0–4 scale: 0 = Very Low, 4 = Very High.
// Scale is professional and clean without emojis.
export const ANSWER_SCALE = [
  { val: 0, num: 1, label: 'Very Low'  },
  { val: 1, num: 2, label: 'Low'       },
  { val: 2, num: 3, label: 'Moderate'  },
  { val: 3, num: 4, label: 'High'      },
  { val: 4, num: 5, label: 'Very High' }
];

// Reduce a raw score onto the legacy 0–20 band used by the existing
// dashboard, journal, and assessment-history features.
export function rescaleToTwenty(raw, maxRaw = ASSESSMENT_QUESTIONS.length * 4) {
  if (maxRaw <= 0) return 0;
  return Math.round((raw / maxRaw) * 20);
}

export function scoreAnswers(answers) {
  // Treat unanswered questions as 2 (neutral) so a single missed answer does
  // not skew the average dramatically.
  const total = answers.reduce((sum, v) => sum + (v === -1 || v == null ? 2 : v), 0);
  return {
    raw: total,
    score: rescaleToTwenty(total, answers.length * 4),
    max: 20
  };
}

export function getCategory(score) {
  if (score >= 17) return { 
    cat: "Thriving",         
    desc: "You are in an excellent mental space. Keep up this positive momentum.",
    statusKey: "thriving",
    color: "#10b981"
  };
  if (score >= 13) return { 
    cat: "Doing Well",       
    desc: "You are doing great. Continue practicing small, positive daily habits.",
    statusKey: "doing-well",
    color: "#0d9488"
  };
  if (score >= 9)  return { 
    cat: "Managing",         
    desc: "You are handling things steadily, with room to nurture your wellbeing.",
    statusKey: "managing",
    color: "#0284c7"
  };
  if (score >= 5)  return { 
    cat: "Needs Attention",  
    desc: "You seem a bit overwhelmed. Take a pause and consider connecting with support.",
    statusKey: "needs-attention",
    color: "#d97706"
  };
  return            { 
    cat: "Critical",         
    desc: "You may be experiencing significant stress. Remember that support is always available.",
    statusKey: "critical",
    color: "#e11d48"
  };
}

// Compute a simple trend (improving / steady / declining) by comparing the
// most recent assessment to the average of the prior three. `history` is
// expected to be sorted newest-first.
export function computeTrend(history) {
  if (!history || history.length < 2) return 'steady';
  const latest = history[0].score;
  const prior  = history.slice(1, 4);
  const avgPrior = prior.reduce((s, h) => s + h.score, 0) / prior.length;
  if (latest - avgPrior >= 2)  return 'improving';
  if (avgPrior - latest >= 2)  return 'declining';
  return 'steady';
}

// Map (category, trend, recommendation?) to a short follow-up suggestion the
// mascot and dashboard can surface. Returns a single string. When the daily
// check-in engine produces a recommendation, it takes priority so Bondhu's
// suggestion always matches the feature the engine just pointed at.
export function getFollowupSuggestion(category, trend = 'steady', recommendation) {
  if (recommendation && recommendation.copy) return recommendation.copy;

  if (category === 'Critical') {
    return "I'm a little worried about you. Could you call someone you trust, or open the helplines? You don't have to be alone with this.";
  }
  if (category === 'Needs Attention') {
    return trend === 'declining'
      ? "Things have dipped a bit. Want to start with a 2-minute box breath, then write down one small thing that helped today?"
      : "A rough day is okay. Try a short walk, then jot down one thing you handled well.";
  }
  if (category === 'Managing') {
    return trend === 'improving'
      ? "Nice — your trend is going up. Let's protect that: a 5-minute journal entry and an early wind-down would compound it."
      : "You're holding steady. A gratitude note and a glass of water would be a kind reset.";
  }
  if (category === 'Doing Well') {
    return "Solid place to be. A short Pomodoro on a goal you care about would carry the day forward.";
  }
  return "You're thriving today. Consider paying it forward — send a kind message to someone you appreciate.";
}

export function isCrisisCategory(category) {
  return category === 'Critical' || category === 'Needs Attention';
}
