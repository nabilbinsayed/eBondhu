/**
 * Toast.jsx — Lightweight, auto-dismissing in-app notification.
 * Usage:
 *   const [toast, setToast] = useState(null);
 *   <Toast message={toast} onClose={() => setToast(null)} />
 *   setToast({ text: 'Done!', tone: 'success' }); // tone: 'success' | 'info' | 'warning'
 */
import { useEffect } from 'react';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

const ICONS = {
  success: <CheckCircle2  size={18} aria-hidden="true" />,
  info:    <Info          size={18} aria-hidden="true" />,
  warning: <AlertTriangle size={18} aria-hidden="true" />,
};

export function Toast({ message, onClose, durationMs = 4000 }) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onClose, durationMs);
    return () => clearTimeout(t);
  }, [message, onClose, durationMs]);

  if (!message) return null;
  const tone = message.tone || 'success';

  return (
    <div
      className={`app-toast app-toast--${tone}`}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <span className="app-toast__icon">{ICONS[tone]}</span>
      <span className="app-toast__text">{message.text}</span>
      <button
        type="button"
        className="app-toast__close"
        onClick={onClose}
        aria-label="Dismiss notification"
      >
        <X size={14} />
      </button>
    </div>
  );
}

export default Toast;
