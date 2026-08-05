/**
 * CompanionMessage — inline companion message card.
 *
 * Placed directly in page layouts (not floating). Feels like part of the page.
 *
 * Props:
 *   text         string          — message text
 *   type         'greeting'|'tip'|'nudge'|'celebration' — visual accent
 *   dismissible  bool            — show dismiss X button (default true)
 *   autoDismiss  number          — auto-dismiss after N ms (0 = never)
 *   action       { label, to }   — optional nav link action button
 *   className    string
 */

import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { CompanionAvatar } from './CompanionAvatar';
import { useCompanion } from '../context/CompanionContext';

export function CompanionMessage({
  text,
  type        = 'greeting',
  dismissible = true,
  autoDismiss = 0,
  action,
  className   = '',
}) {
  const companion = useCompanion();
  const [visible, setVisible]   = useState(true);
  const [exiting, setExiting]   = useState(false);
  const timerRef = useRef(null);

  const dismiss = () => {
    setExiting(true);
    timerRef.current = setTimeout(() => setVisible(false), 220);
  };

  useEffect(() => {
    if (autoDismiss > 0) {
      timerRef.current = setTimeout(dismiss, autoDismiss);
    }
    return () => clearTimeout(timerRef.current);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoDismiss]);

  if (!visible || !text) return null;

  return (
    <div
      className={[
        'companion-message',
        `companion-message--${type}`,
        exiting ? 'companion-message--exit' : 'companion-message--enter',
        className,
      ].filter(Boolean).join(' ')}
      role="status"
      aria-live="polite"
    >
      {/* Mood-accent left border is handled by CSS */}
      <CompanionAvatar
        size="sm"
        mood={companion.mood}
        animation={type === 'celebration' ? 'celebrate' : 'idle'}
        glow={false}
        className="companion-message__avatar"
      />

      <div className="companion-message__body">
        <p className="companion-message__text">{text}</p>

        {action && (
          <Link
            to={action.to}
            className="companion-message__action"
          >
            {action.label} →
          </Link>
        )}
      </div>

      {dismissible && (
        <button
          type="button"
          className="companion-message__dismiss"
          onClick={dismiss}
          aria-label="Dismiss companion message"
        >
          <X size={13} strokeWidth={2.5} />
        </button>
      )}
    </div>
  );
}

export default CompanionMessage;
