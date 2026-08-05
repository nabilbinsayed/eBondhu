/**
 * @deprecated
 * MascotWidget floating pop-up has been replaced by the soulful Companion system:
 * - <CompanionAvatar /> (reusable avatar with mood & motion)
 * - <CompanionMessage /> (contextual inline card)
 * - Companion presence in sidebar & mobile header
 */
export function MascotWidget() {
  return null;
}
export default MascotWidget;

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
  const [speech, setSpeech] = useState(null);
  const [userDismissed, setUserDismissed] = useState(false);
  const location = useLocation();
  const { user } = useAuth();
  const mental = useMentalState();
  const timerRef = useRef(null);

  // Auto-dismiss helper (default 6 seconds)
  const showSpeechWithAutoDismiss = (text, duration = 6000) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setSpeech(text);
    setUserDismissed(false);
    if (duration > 0) {
      timerRef.current = setTimeout(() => {
        setSpeech(null);
      }, duration);
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // Show context-aware tip for 6s on route change, then auto-dismiss
  useEffect(() => {
    setUserDismissed(false);
    const path = location.pathname;
    let next = null;

    if (path === '/dashboard') {
      const hour = new Date().getHours();
      const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
      next = `${greeting}${user ? ', ' + user.name : ''}! How are you feeling today? Click me for a wellness tip.`;
    } else if (path === '/goals') {
      next = 'Break down big mountains into tiny steps. One task at a time!';
    } else if (path === '/journal') {
      next = 'Write down your thoughts. Putting feelings into words helps clear the mind.';
    } else if (path.includes('/pomodoro')) {
      next = 'Focus on your task, and I will keep track of the timer!';
    } else if (path.includes('/meditation')) {
      next = 'Inhale peace, exhale tension. Let us center ourselves.';
    } else if (path.includes('/breathing')) {
      next = 'Follow the circle to regulate your breath and calm your mind.';
    }

    const moodLine = pickByMood(mental.currentMood, mental.trend);
    if (mental.currentMood && moodLine) {
      next = moodLine;
    } else if (mental.suggestion && path === '/dashboard') {
      next = mental.suggestion;
    }

    if (next) {
      showSpeechWithAutoDismiss(next, 6000);
    } else {
      setSpeech(null);
    }
  }, [location.pathname, user, mental.currentMood, mental.trend, mental.suggestion]);

  const handleMascotClick = () => {
    if (speech) {
      // Toggle off if clicked while active
      if (timerRef.current) clearTimeout(timerRef.current);
      setSpeech(null);
    } else {
      // Show new random tip
      const randomTip = TIPS[Math.floor(Math.random() * TIPS.length)];
      showSpeechWithAutoDismiss(randomTip, 7000);
    }
  };

  const handleDismiss = (e) => {
    e.stopPropagation();
    if (timerRef.current) clearTimeout(timerRef.current);
    setSpeech(null);
    setUserDismissed(true);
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
      {speech && !userDismissed && (
        <div 
          className="mascot-speech-bubble"
          style={{ 
            display: 'flex', 
            gap: '0.5rem', 
            alignItems: 'flex-start',
            maxWidth: '240px',
            textAlign: 'left'
          }}
        >
          <span style={{ flex: 1 }}>{speech}</span>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Close tip"
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              padding: '2px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '50%',
              lineHeight: 1,
              flexShrink: 0
            }}
          >
            <X size={14} />
          </button>
        </div>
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
export default MascotWidget;
