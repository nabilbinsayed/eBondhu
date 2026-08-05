/**
 * companionDialogue.js
 * Pure utility — no imports, no side effects.
 * Generates contextual, personalized companion speech for every surface
 * in the app. All functions accept a `name` parameter (the user's chosen
 * mascot name) so messages always feel personal.
 */

// ─── Helpers ────────────────────────────────────────────────────────────────

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function timeOfDay(hour) {
  if (hour < 5)  return 'latenight';
  if (hour < 10) return 'morning';
  if (hour < 13) return 'midday';
  if (hour < 17) return 'afternoon';
  if (hour < 21) return 'evening';
  return 'night';
}

// ─── Dashboard Greeting ──────────────────────────────────────────────────────

export function getCompanionGreeting(name, hour, moodCategory, trend) {
  const tod = timeOfDay(hour);

  if (tod === 'latenight') {
    return pick([
      `Hey… still up? ${name} is here. Take it easy tonight.`,
      `It's late. ${name} won't lecture you — just here if you need company.`,
      `Quiet hours. ${name} is keeping one eye open, just in case.`,
    ]);
  }

  if (moodCategory === 'Critical' || moodCategory === 'Needs Attention') {
    return trend === 'improving'
      ? pick([
          `${name} notices things are getting a little brighter. Keep going.`,
          `There's a shift in the right direction. ${name} sees it.`,
        ])
      : pick([
          `Rough patch. ${name} isn't going anywhere — one step is enough today.`,
          `${name} is right here. You don't have to figure it all out right now.`,
          `Not every day is easy. ${name} knows that. Be gentle with yourself.`,
        ]);
  }

  if (moodCategory === 'Thriving') {
    return pick([
      `${name} can feel that energy from here. Today is yours.`,
      `Look at you thriving! ${name} is genuinely proud.`,
      `Big green light from ${name} — today has real potential.`,
    ]);
  }

  const greetings = {
    morning: [
      `Morning! ${name} is ready whenever you are.`,
      `Good morning. ${name} hopes you slept well.`,
      `Rise and shine — ${name} has been waiting to catch up.`,
    ],
    midday: [
      `Hey! ${name} checking in at midday. How's it going?`,
      `Midday visit from ${name}. Taking any breaks today?`,
      `${name} thinks now is a good time for a glass of water.`,
    ],
    afternoon: [
      `Afternoon! ${name} is still with you.`,
      `The day isn't over — ${name} is rooting for the home stretch.`,
      `${name} hopes the afternoon is treating you well.`,
    ],
    evening: [
      `Evening. Time to wind down gently — ${name} suggests it.`,
      `${name} is glad you're here. How was your day?`,
      `Good evening. ${name} thinks you've earned some rest soon.`,
    ],
    night: [
      `Getting late. ${name} wants to make sure you're okay.`,
      `${name} is here for a little while longer. How are you really doing?`,
    ],
  };

  return pick(greetings[tod] || greetings.afternoon);
}

// ─── Page Context Tips ───────────────────────────────────────────────────────

export function getPageContext(name, page, moodCategory, extra = {}) {
  const contexts = {
    goals: {
      allDone: [
        `Every task checked off! ${name} is doing a little dance for you. 🎉`,
        `You cleared your list. ${name} is absolutely delighted.`,
      ],
      hasTasks: [
        `One task at a time. ${name} believes in your focus.`,
        `${name} is keeping score — you're doing great.`,
        `Mountains become hills when you break them down. ${name} knows this.`,
      ],
      empty: [
        `No tasks yet. Add one — even a tiny one — and ${name} will cheer you on.`,
        `${name} is ready to track your goals. What's first on your list?`,
      ],
    },
    journal: {
      hasEntry: [
        `${name} saw your entry. That kind of honesty takes courage.`,
        `You wrote today. ${name} thinks that matters more than you know.`,
        `Reflection done! ${name} is proud you took the time.`,
      ],
      noEntry: [
        `${name} is curious about your day. Even one sentence counts.`,
        `No entry yet. A thought, a feeling, anything — ${name} is listening.`,
        `Journaling doesn't have to be long. Just honest. ${name} will hold it safe.`,
      ],
    },
    tools: {
      hasRecommendation: [
        `${name} thinks ${extra.recommendation || 'a short break'} might be exactly what you need right now.`,
        `Based on how things have been going, ${name} is nudging you toward ${extra.recommendation || 'some self-care'}.`,
      ],
      general: [
        `Pick whatever feels right. ${name} trusts your instincts.`,
        `${name} is a fan of the breathing exercise. Just saying.`,
        `All tools, all yours. ${name} will be here when you're done.`,
      ],
    },
    meditation: {
      before: [
        `Let's find some stillness together. ${name} will be right here.`,
        `Ready? ${name} is settling in alongside you.`,
        `Even 5 minutes changes something. ${name} knows this from experience.`,
      ],
      after: [
        `How was that? ${name} hopes you found a moment of quiet.`,
        `Well done. ${name} felt that too, somehow.`,
        `You came back. That's the whole practice. ${name} is proud.`,
      ],
    },
    breathing: {
      before: [
        `Follow the rhythm. ${name} is breathing with you.`,
        `In and out. ${name} will match your pace.`,
        `The breath always knows the way. ${name} will guide gently.`,
      ],
    },
    pomodoro: {
      break: [
        `Break time! ${name} says: stretch your shoulders. Seriously.`,
        `You earned it. ${name} suggests a short walk or a glass of water.`,
        `Rest is part of the work. ${name} insists.`,
        `Good session. ${name} hopes you're proud of that focus.`,
      ],
      done: [
        `Another session in the books! ${name} is keeping count.`,
        `That focus was real. ${name} noticed.`,
        `One pomodoro closer to the goal. ${name} is tracking it.`,
      ],
    },
  };

  if (!contexts[page]) return null;
  const pageCtx = contexts[page];

  // Smart key selection based on extra state
  if (page === 'goals') {
    if (extra.allDone) return pick(pageCtx.allDone);
    if (extra.hasTasks) return pick(pageCtx.hasTasks);
    return pick(pageCtx.empty);
  }
  if (page === 'journal') {
    return pick(extra.hasEntry ? pageCtx.hasEntry : pageCtx.noEntry);
  }
  if (page === 'tools') {
    return pick(extra.hasRecommendation ? pageCtx.hasRecommendation : pageCtx.general);
  }
  if (page === 'meditation') {
    return pick(extra.phase === 'after' ? pageCtx.after : pageCtx.before);
  }
  if (page === 'breathing') return pick(pageCtx.before);
  if (page === 'pomodoro') {
    return pick(extra.phase === 'done' ? pageCtx.done : pageCtx.break);
  }

  return null;
}

// ─── Celebrations ────────────────────────────────────────────────────────────

export function getCelebration(name, event) {
  const celebrations = {
    taskDone: [
      `Task complete! ${name} does a little spin.`,
      `Check! ${name} is celebrating with you.`,
      `Done and dusted. ${name} approves.`,
    ],
    allTasksDone: [
      `Every task cleared! ${name} is genuinely over the moon.`,
      `You did it — all of them! ${name} is so proud right now.`,
      `Full clear! ${name} says you've earned something nice today.`,
    ],
    moodHappy: [
      `Thriving today! ${name} can feel it.`,
      `That energy is contagious. ${name} is soaking it up.`,
      `Happy days! ${name} is here to celebrate with you.`,
    ],
    streakMilestone: [
      `${name} has been counting — that's a real streak!`,
      `Consistency is a superpower. ${name} thinks you have it.`,
    ],
    journalDone: [
      `You wrote today. ${name} thinks that's worth celebrating.`,
      `Entry done! ${name} is holding that thought safely.`,
    ],
    meditationDone: [
      `Session complete. ${name} is genuinely calm now.`,
      `You showed up for yourself. ${name} saw it.`,
    ],
  };

  return pick(celebrations[event] || celebrations.taskDone);
}

// ─── Mood-Aware Nudges ───────────────────────────────────────────────────────

export function getMoodNudge(name, moodCategory, trend) {
  if (moodCategory === 'Critical') {
    return pick([
      `${name} is a little worried about you. Please reach out to someone you trust — you don't have to carry this alone.`,
      `Rough times don't last. ${name} is right here. The helplines are always open too.`,
    ]);
  }
  if (moodCategory === 'Needs Attention') {
    return trend === 'declining'
      ? pick([
          `Things have dipped a bit. A 2-minute box breath, then one small win — ${name} thinks that's a plan.`,
          `${name} sees the dip. A short walk and one kind thought about yourself. That's all.`,
        ])
      : pick([
          `A tough day is just a day. ${name} says: jot down one thing you handled well.`,
          `You're still here, still trying. ${name} counts that as a win.`,
        ]);
  }
  if (moodCategory === 'Managing') {
    return trend === 'improving'
      ? pick([
          `Nice — things are shifting upward. ${name} wants to protect that momentum.`,
          `The trend is good. ${name} suggests keeping the habits that got you here.`,
        ])
      : pick([
          `Steady is underrated. ${name} thinks you're doing better than you feel.`,
          `Holding the line counts. ${name} is quietly impressed.`,
        ]);
  }
  if (moodCategory === 'Doing Well') {
    return pick([
      `Solid place to be. ${name} thinks a focused Pomodoro session would make today sing.`,
      `Doing well! ${name} is here if you want to push for great.`,
    ]);
  }
  // Thriving
  return pick([
    `You're thriving. ${name} suggests paying it forward — send someone a kind word today.`,
    `Peak form. ${name} says don't forget to enjoy this.`,
  ]);
}

// ─── Idle Quips (sidebar click, no context) ──────────────────────────────────

export function getIdleQuip(name, hour) {
  const tod = timeOfDay(hour);

  if (tod === 'latenight' || tod === 'night') {
    return pick([
      `Still here with you. ${name} never sleeps… well, almost never.`,
      `Late night energy. ${name} is impressed.`,
      `The quiet hours have their own magic. ${name} agrees.`,
    ]);
  }

  return pick([
    `${name} is here! Anything on your mind?`,
    `You clicked! ${name} is delighted.`,
    `Just your friendly ${name}, checking in.`,
    `Hi! ${name} thinks you could use a water break.`,
    `${name} appreciates you. That's it, that's the message.`,
    `Remember to breathe. ${name} does, and it helps.`,
    `${name} has been thinking — you're doing better than you think.`,
    `A moment with ${name}. Priceless. (Also free.)`,
  ]);
}

// ─── Wellness Tips Pool ──────────────────────────────────────────────────────

export const WELLNESS_TIPS = [
  "Drink a glass of water right now. Seriously.",
  "Rest your eyes for 20 seconds — look at something far away.",
  "Roll your shoulders back. Hold. Release.",
  "Take one slow, deliberate breath right now.",
  "A 5-minute walk changes your brain chemistry. Worth it.",
  "Your worth isn't measured in productivity. Take a breath.",
  "Gratitude: name one thing that went okay today.",
  "Stand up and stretch if you've been sitting for over an hour.",
  "Hydration is self-care. Another glass won't hurt.",
  "Notice something beautiful near you, however small.",
];

export function getRandomTip() {
  return pick(WELLNESS_TIPS);
}
