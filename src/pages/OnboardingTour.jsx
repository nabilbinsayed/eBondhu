import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Target, BookOpen, Wrench, Sparkles, ChevronRight, ChevronLeft, CheckCircle, Timer, Wind, CircleDot } from 'lucide-react';
import mascotImg from '../assets/bondhu_mascot.png';

export function OnboardingTour() {
  const navigate = useNavigate();
  const [slide, setSlide] = useState(0);

  const handleFinish = () => {
    sessionStorage.removeItem('justFinishedOnboarding');
    navigate('/dashboard');
  };

  const slides = [
    {
      icon: <Target size={32} color="var(--primary-500)" />,
      title: "Your Goal Tree",
      subtitle: "Connect daily actions to lifelong ambitions",
      content: (
        <div style={{ textAlign: 'left', background: 'var(--bg-surface)', padding: '1.5rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--glass-border)', marginBlock: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--glass-border)' }}>
            <span style={{ background: 'var(--primary-100)', color: 'var(--primary-600)', padding: '0.2rem 0.6rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>LIFE</span>
            <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>Overarching aspiration & purpose</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--glass-border)', paddingLeft: '1.25rem' }}>
            <span style={{ background: '#d1fae5', color: '#065f46', padding: '0.2rem 0.6rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>WEEKLY</span>
            <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>Step-by-step milestones</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', paddingLeft: '2.5rem' }}>
            <span style={{ background: '#fef3c7', color: '#92400e', padding: '0.2rem 0.6rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>DAILY</span>
            <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>Actionable tasks linked to Pomodoro timer</span>
          </div>
        </div>
      ),
      buttonText: "Next: Daily Journal →"
    },
    {
      icon: <BookOpen size={32} color="var(--accent-400)" />,
      title: "Your Daily Journal",
      subtitle: "Your anchor for daily reflection and gratitude",
      content: (
        <div style={{ textAlign: 'center', marginBlock: '1.5rem' }}>
          <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '1.25rem', fontSize: '0.95rem' }}>
            eBondhu now combines free-form journaling with structured <b>3-item gratitude tracking</b> in a single calming space.
          </p>
          <div style={{ background: 'var(--bg-surface)', padding: '1rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--glass-border)', display: 'inline-block', textAlign: 'left', width: '100%' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--accent-500)', fontWeight: 600, fontSize: '0.85rem', marginBottom: '0.5rem' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#ef4444', display: 'inline-block' }} />
              Daily Reflection Badge
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>
              You'll see a small unread badge on your Journal nav item each day as a gentle nudge to pause and reflect.
            </p>
          </div>
        </div>
      ),
      buttonText: "Next: Your Tools →"
    },
    {
      icon: <Wrench size={32} color="#10b981" />,
      title: "Your Wellness Tools Hub",
      subtitle: "Practical instruments to stay focused, calm, and present",
      content: (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.8rem', marginBlock: '1.5rem', textAlign: 'left' }}>
          <div style={{ background: 'var(--bg-surface)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--glass-border)' }}>
            <Timer size={22} color="#f59e0b" style={{ marginBottom: '0.5rem' }} />
            <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '0.3rem' }}>Pomodoro Timer</h4>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>Focus sessions linked directly to your daily goals.</p>
          </div>
          <div style={{ background: 'var(--bg-surface)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--glass-border)' }}>
            <Wind size={22} color="#3b82f6" style={{ marginBottom: '0.5rem' }} />
            <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '0.3rem' }}>Meditation</h4>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>Guided audio scripts and calming body scans.</p>
          </div>
          <div style={{ background: 'var(--bg-surface)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--glass-border)' }}>
            <CircleDot size={22} color="#10b981" style={{ marginBottom: '0.5rem' }} />
            <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '0.3rem' }}>Breathing</h4>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>4-7-8, box breathing, and nervous system regulation.</p>
          </div>
        </div>
      ),
      buttonText: "Next: You're all set! →"
    },
    {
      icon: <img src={mascotImg} alt="Bondhu Mascot" style={{ width: '70px', height: '70px', animation: 'float 3s ease-in-out infinite alternate' }} />,
      title: "You're All Set!",
      subtitle: "Bondhu is ready to walk this path with you.",
      content: (
        <div style={{ textAlign: 'center', marginBlock: '1.5rem' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: 1.6, maxWidth: '440px', marginInline: 'auto' }}>
            Your goals are set, your tools are ready, and your personalized dashboard is waiting. Let's begin your journey!
          </p>
        </div>
      ),
      buttonText: "Go to Dashboard"
    }
  ];

  const current = slides[slide];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-deep)', padding: '2rem 1rem' }}>
      <div className="glass-card fade-in-up" style={{ width: '100%', maxWidth: '600px', padding: '2.5rem 2rem', textAlign: 'center', position: 'relative' }}>
        {/* Skip button in top right */}
        <button 
          onClick={handleFinish} 
          style={{ position: 'absolute', top: '1.25rem', right: '1.25rem', background: 'transparent', border: 'none', color: 'var(--text-muted)', fontSize: '0.85rem', cursor: 'pointer', fontWeight: 600 }}
        >
          Skip tour
        </button>

        {/* Slide icon */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}>
          {current.icon}
        </div>

        {/* Slide Header */}
        <h2 style={{ fontSize: '1.75rem', fontWeight: 800, marginBottom: '0.4rem', color: 'var(--text-primary)' }}>
          {current.title}
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', margin: 0 }}>
          {current.subtitle}
        </p>

        {/* Slide Content */}
        {current.content}

        {/* Slide Progress Dots */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginBottom: '1.75rem' }}>
          {slides.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setSlide(idx)}
              style={{
                width: slide === idx ? '24px' : '8px',
                height: '8px',
                borderRadius: '4px',
                background: slide === idx ? 'var(--primary-500)' : 'var(--glass-border)',
                border: 'none',
                cursor: 'pointer',
                transition: 'all 0.3s ease'
              }}
              aria-label={`Go to slide ${idx + 1}`}
            />
          ))}
        </div>

        {/* Navigation Buttons */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          {slide > 0 ? (
            <button
              className="btn btn-secondary"
              onClick={() => setSlide(slide - 1)}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
            >
              <ChevronLeft size={18} />
              <span>Back</span>
            </button>
          ) : (
            <div />
          )}

          <button
            className="btn btn-primary"
            onClick={() => {
              if (slide < slides.length - 1) {
                setSlide(slide + 1);
              } else {
                handleFinish();
              }
            }}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: '180px', justifyContent: 'center' }}
          >
            <span>{current.buttonText}</span>
            {slide === slides.length - 1 ? <CheckCircle size={18} /> : <ChevronRight size={18} />}
          </button>
        </div>
      </div>
    </div>
  );
}
export default OnboardingTour;
