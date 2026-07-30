import React from 'react';
import { ShieldAlert, Phone, HeartHandshake, LifeBuoy } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function CrisisSupportCard({ severity, score, maxScore, scaleTitle }) {
  const { user } = useAuth();

  const handleOpenCrisisModal = () => {
    window.dispatchEvent(new CustomEvent('ebondhu-trigger-crisis', { 
      detail: { source: 'assessment_results' } 
    }));
  };

  return (
    <div 
      className="glass-card fade-in-up" 
      style={{ 
        padding: '1.5rem', 
        borderColor: 'rgba(239, 68, 68, 0.4)', 
        background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.08) 0%, rgba(15, 23, 42, 0.6) 100%)',
        borderRadius: 'var(--radius-lg)',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.25rem'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem' }}>
        <div 
          style={{ 
            padding: '0.6rem', 
            borderRadius: '50%', 
            background: 'rgba(239, 68, 68, 0.15)', 
            color: '#ef4444',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}
        >
          <ShieldAlert size={24} />
        </div>
        <div>
          <h4 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>
            Support &amp; Guidance Available
          </h4>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
            Hey {user?.name || 'there'} — your {scaleTitle || 'assessment'} score ({score}/{maxScore} · {severity || 'High Severity'}) suggests you may be experiencing significant distress right now. Please remember that you don&apos;t have to carry this alone. Talking with a mental health professional, counselor, or someone you trust can help.
          </p>
        </div>
      </div>

      {/* Helpline Info Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.75rem' }}>
        <div className="crisis-helpline-card" style={{ margin: 0 }}>
          <div className="crisis-helpline-card__body">
            <h4>Kaan Pete Roi <span className="crisis-helpline-card__bn">(কান পেতে রই)</span></h4>
            <span>Emotional support &amp; suicide prevention</span>
          </div>
          <a href="tel:16789" className="crisis-helpline-card__num">16789</a>
        </div>

        <div className="crisis-helpline-card" style={{ margin: 0 }}>
          <div className="crisis-helpline-card__body">
            <h4>National Emergency Helpline</h4>
            <span>Government resource helpline</span>
          </div>
          <a href="tel:09612000000" className="crisis-helpline-card__num">09612000000</a>
        </div>
      </div>

      {/* Action Buttons */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', paddingTop: '0.25rem' }}>
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleOpenCrisisModal}
          style={{ background: '#ef4444', borderColor: '#ef4444' }}
        >
          <LifeBuoy size={16} />
          <span>Open Emergency Support Modal</span>
        </button>

        <a 
          href="tel:16789" 
          className="btn btn-secondary"
        >
          <Phone size={16} />
          <span>Call 16789 Now</span>
        </a>

        <a
          href="https://www.facebook.com/kaan.pete.roi"
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-secondary"
        >
          <HeartHandshake size={16} />
          <span>Kaan Pete Roi Facebook</span>
        </a>
      </div>
    </div>
  );
}

export default CrisisSupportCard;
