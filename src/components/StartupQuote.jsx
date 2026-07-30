import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, X, ArrowRight } from 'lucide-react';

const QUOTES = [
  { text: 'You are the author of your own story.', author: 'Inspiring Thought' },
  { text: 'Wellbeing is not a destination, it is a daily way of traveling.', author: 'Anonymous' },
  { text: 'The greatest wealth is mental peace.', author: 'Virgil' },
  { text: 'Happiness is when what you think, what you say, and what you do are in harmony.', author: 'Mahatma Gandhi' },
  { text: 'Act as if what you do makes a difference. It does.', author: 'William James' },
  { text: 'Your present circumstances don’t determine where you can go; they merely determine where you start.', author: 'Nido Qubein' },
  { text: 'Small steps every day.', author: 'eBondhu' }
];

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function formatToday() {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  });
}

export function StartupQuote() {
  const [dismissed, setDismissed] = useState(() => {
    return localStorage.getItem('ebondhu_quote_date') === todayKey();
  });

  if (dismissed) return null;

  const today = new Date();
  const quote = QUOTES[(today.getDate() + today.getMonth()) % QUOTES.length];

  const handleDismiss = () => {
    localStorage.setItem('ebondhu_quote_date', todayKey());
    setDismissed(true);
  };

  const content = (
    <div className="startup-quote-overlay" onClick={handleDismiss}>
      <div
        className="glass-card startup-quote-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <button
          className="startup-quote-close"
          aria-label="Dismiss"
          onClick={handleDismiss}
          type="button"
        >
          <X size={16} />
        </button>

        <div className="startup-quote-icon">
          <Sparkles size={22} />
        </div>

        <span className="startup-quote-date">{formatToday()}</span>

        <p className="startup-quote-text" style={{ fontSize: '1.25rem', fontWeight: 700, marginBlock: '1.25rem', lineHeight: 1.4 }}>
          &ldquo;{quote.text}&rdquo;
        </p>

        <button
          className="btn btn-primary startup-quote-cta"
          onClick={handleDismiss}
          type="button"
        >
          <span>Begin your day</span>
          <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}

export default StartupQuote;
