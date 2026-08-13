import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { ShieldAlert, Phone, HeartHandshake, X } from 'lucide-react';

export function CrisisModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [canClose, setCanClose] = useState(true);
  const [countdown, setCountdown] = useState(0);
  const { user } = useAuth();
  const loggedRef = useRef(false);

  useEffect(() => {
    const handleCrisisTrigger = (e) => {
      setIsOpen(true);
      setCanClose(false);
      setCountdown(5);

      if (!loggedRef.current) {
        loggedRef.current = true;
        api.post('/api/crisis', {
          source: (e?.detail?.source) || 'manual',
          context: `modal opened (user=${user?.id || 'unknown'})`
        }).catch(() => {});
      }
    };

    window.addEventListener('ebondhu-trigger-crisis', handleCrisisTrigger);
    return () => window.removeEventListener('ebondhu-trigger-crisis', handleCrisisTrigger);
  }, [user]);

  useEffect(() => {
    if (!isOpen) loggedRef.current = false;
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    } else {
      setCanClose(true);
    }
  }, [countdown]);

  useEffect(() => {
    if (!isOpen || !canClose) return;
    const onKey = (e) => { if (e.key === 'Escape') setIsOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, canClose]);

  if (!isOpen) return null;

  const handleBackdrop = (e) => {
    if (canClose && e.target === e.currentTarget) setIsOpen(false);
  };

  const content = (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="crisis-title" onClick={handleBackdrop}>
      <div className="modal-content crisis-modal fade-in-up">
        {canClose ? (
          <button
            type="button"
            className="modal-close"
            onClick={() => setIsOpen(false)}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        ) : (
          <span className="crisis-countdown" aria-live="polite">
            Please read… ({countdown}s)
          </span>
        )}

        <div className="crisis-header">
          <span className="crisis-icon" aria-hidden="true">
            <ShieldAlert size={20} />
          </span>
          <h2 id="crisis-title">You are not alone, friend.</h2>
        </div>

        <p className="crisis-lede">
          Hey {user ? user.name : 'there'} — it sounds like a really hard moment. Your life matters,
          and people trained to help are available right now, free and confidential.
        </p>

        <div className="crisis-helpline-card">
          <div className="crisis-helpline-card__body">
            <h4>Kaan Pete Roi <span className="crisis-helpline-card__bn">(কান পেতে রই)</span></h4>
            <span>Emotional support &amp; suicide prevention</span>
          </div>
          <a href="tel:16789" className="crisis-helpline-card__num">16789</a>
        </div>

        <div className="crisis-helpline-card">
          <div className="crisis-helpline-card__body">
            <h4>National Emergency Helpline</h4>
            <span>Government resource helpline</span>
          </div>
          <a href="tel:09612000000" className="crisis-helpline-card__num">09612000000</a>
        </div>

        <div className="crisis-actions">
          <a
            href="https://www.facebook.com/kaan.pete.roi"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary"
          >
            <HeartHandshake size={16} />
            <span>Kaan Pete Roi Page</span>
          </a>
          <a href="tel:16789" className="btn btn-primary">
            <Phone size={16} />
            <span>Call 16789 now</span>
          </a>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}

export default CrisisModal;
