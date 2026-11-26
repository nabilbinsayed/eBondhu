// Guided meditation scripts. Each entry pairs a script id with a list of phrases
// (each displayed for `seconds` while the breathing animation cycles in sync).
// Total runtime = sum(seconds) for the script.

export const MEDITATION_SCRIPTS = [
  {
    id: 'grounding-3',
    title: '3-Minute Grounding',
    durationLabel: '3 min',
    description: 'A short grounding reset. Focus on the five senses to anchor yourself in the present moment.',
    phrases: [
      { text: 'Settle into your seat. Let your shoulders drop.', seconds: 30 },
      { text: 'Notice five things you can see.', seconds: 36 },
      { text: 'Notice four things you can hear.', seconds: 36 },
      { text: 'Notice three things you can feel against your skin.', seconds: 36 },
      { text: 'Notice two things you can smell.', seconds: 24 },
      { text: 'Notice one thing you can taste.', seconds: 18 }
    ]
  },
  {
    id: 'body-scan-5',
    title: '5-Minute Body Scan',
    durationLabel: '5 min',
    description: 'Slowly sweep attention through your body. Soften any tension you discover.',
    phrases: [
      { text: 'Begin with a long, gentle inhale and a slow exhale.', seconds: 30 },
      { text: 'Bring awareness to the crown of your head.', seconds: 50 },
      { text: 'Soften your jaw, your forehead, the space between your brows.', seconds: 50 },
      { text: 'Travel down through your neck and shoulders. Let them release.', seconds: 50 },
      { text: 'Notice your arms, your hands, each finger.', seconds: 50 },
      { text: 'Soften your chest and belly. Follow the breath.', seconds: 50 },
      { text: 'Move into your hips, your legs, all the way down to your feet.', seconds: 50 }
    ]
  },
  {
    id: 'loving-kindness-5',
    title: '5-Minute Loving-Kindness',
    durationLabel: '5 min',
    description: 'Silently repeat well-wishes for yourself and others. A practice of warmth and compassion.',
    phrases: [
      { text: 'Picture yourself, exactly as you are, with kindness.', seconds: 45 },
      { text: 'May I be safe. May I be healthy. May I be at peace.', seconds: 60 },
      { text: 'Now picture someone you love easily.', seconds: 45 },
      { text: 'May you be safe. May you be healthy. May you be at peace.', seconds: 60 },
      { text: 'Picture someone you find neutral, like a neighbor or shopkeeper.', seconds: 45 },
      { text: 'May you be safe. May you be healthy. May you be at peace.', seconds: 60 },
      { text: 'Finally, hold all beings in your awareness.', seconds: 45 }
    ]
  },
  {
    id: 'breath-focus-10',
    title: '10-Minute Breath Focus',
    durationLabel: '10 min',
    description: 'A longer sit. Simply return to the breath whenever the mind wanders. That is the practice.',
    phrases: [
      { text: 'Arrive in your body. Notice where you are right now.', seconds: 60 },
      { text: 'Let the breath find its own natural rhythm.', seconds: 120 },
      { text: 'When the mind wanders, gently guide it back to the breath.', seconds: 150 },
      { text: 'Each return is a small act of kindness toward yourself.', seconds: 150 },
      { text: 'Rest in the silence between the in-breath and the out-breath.', seconds: 120 }
    ]
  }
];

export function getScriptById(id) {
  return MEDITATION_SCRIPTS.find((s) => s.id === id) || MEDITATION_SCRIPTS[0];
}

export function scriptTotalSeconds(script) {
  return script.phrases.reduce((sum, p) => sum + p.seconds, 0);
}