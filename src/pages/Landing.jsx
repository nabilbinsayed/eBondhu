import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Heart,
  Smile,
  Compass,
  BookOpen,
  Timer,
  Wind,
  User,
  ShieldAlert,
  Database,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Lock,
  Activity,
  Target,
  Brain,
  Clock
} from 'lucide-react';
import { getCategory } from '../utils/assessment';
import { CompanionAvatar } from '../components/CompanionAvatar';

const SPOTLIGHT_STATES = [
  { id: 'happy', anim: 'bounce', quote: '"You\'re doing amazing! Let\'s celebrate this win together!"', label: 'Celebrating' },
  { id: 'content', anim: 'breathe', quote: '"Peaceful and steady. A great day to build your habits."', label: 'Peaceful' },
  { id: 'concerned', anim: 'think', quote: '"Heavy day? Take a breath. I\'m right here with you."', label: 'Empathetic' },
  { id: 'sleepy', anim: 'sleep', quote: '"Getting late... time to wind down and rest for tomorrow."', label: 'Wind-Down' },
];

export function Landing() {
  const [spotlightIdx, setSpotlightIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setSpotlightIdx(prev => (prev + 1) % SPOTLIGHT_STATES.length);
    }, 3800);
    return () => clearInterval(timer);
  }, []);

  const currentSpotlight = SPOTLIGHT_STATES[spotlightIdx];

  const [assessmentIndex, setAssessmentIndex] = useState(0);
  const [assessmentScore, setAssessmentScore] = useState(0);
  const [assessmentComplete, setAssessmentComplete] = useState(false);

  const assessmentQuestions = [
    { question: 'How calm and relaxed have you felt today?', label: 'Calmness' },
    { question: 'How active and energetic did you feel today?', label: 'Energy' },
    { question: 'Have you felt satisfied with your achievements today?', label: 'Satisfaction' },
    { question: 'How connected did you feel to others today?', label: 'Connection' },
    { question: 'How optimistic are you feeling about tomorrow?', label: 'Optimism' }
  ];

  const handleAssessmentAnswer = (score) => {
    const nextScore = assessmentScore + score;
    setAssessmentScore(nextScore);
    if (assessmentIndex < assessmentQuestions.length - 1) {
      setAssessmentIndex(assessmentIndex + 1);
    } else {
      setAssessmentComplete(true);
    }
  };

  const getAssessmentCategory = (score) => getCategory(score);

  const features = [
    { icon: <Smile size={22} />, title: 'Daily Check-Ins', desc: 'Quick emotional temperature checks that reveal mood patterns over time.', tag: 'Mood' },
    { icon: <Compass size={22} />, title: 'Goals Tracker', desc: 'Translate long-term goals into manageable weekly and daily checklists.', tag: 'Focus' },
    { icon: <BookOpen size={22} />, title: 'Daily Journal', desc: 'A secure digital diary to capture reflections, thoughts, and memories.', tag: 'Reflect' },
    { icon: <Heart size={22} />, title: 'Gratitude Board', desc: 'List three things you are grateful for each day to build positivity.', tag: 'Positivity' },
    { icon: <Timer size={22} />, title: 'Pomodoro Focus', desc: 'Dedicated work timers with ambient sounds to keep you productive.', tag: 'Productivity' },
    { icon: <Wind size={22} />, title: 'Breathing Guide', desc: 'Interactive box breathing exercises to reduce stress in seconds.', tag: 'Calm' },
    { icon: <User size={22} />, title: 'Bondhu Mascot', desc: 'Your personal avatar that celebrates progress and supports low moments.', tag: 'Companion' },
    { icon: <ShieldAlert size={22} />, title: 'Crisis Protection', desc: 'Built-in flags that surface helpline links when stress scores peak.', tag: 'Safety' },
    { icon: <Database size={22} />, title: 'Secure Storage', desc: 'Persistent local storage to keep your journals and progress intact.', tag: 'Private' }
  ];

  const valueProps = [
    { icon: <Brain size={18} />, label: 'Evidence-informed' },
    { icon: <Lock size={18} />, label: 'Private by design' },
    { icon: <Activity size={18} />, label: 'Track every day' }
  ];

  const stats = [
    { value: '9', label: 'Core wellbeing tools' },
    { value: '3-tier', label: 'Goal hierarchy' },
    { value: '24/7', label: 'Crisis support' },
    { value: '100%', label: 'Your data, your device' }
  ];

  return (
    <div className="landing-layout" style={{ minHeight: '100vh', background: 'var(--bg-deep)' }}>
      {/* Navbar */}
      <nav className="landing-navbar">
        <div className="container landing-nav-container">
          <Link to="/" className="nav-brand" aria-label="eBondhu home">
            <span className="nav-brand-mark" aria-hidden="true">
              <Heart size={18} strokeWidth={2.25} fill="currentColor" />
            </span>
            <span className="nav-brand-text">
              <span className="gradient-text">eBondhu</span>
              <span className="nav-brand-sub">wellbeing</span>
            </span>
          </Link>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <Link to="/login" className="btn-tertiary">Sign In</Link>
            <Link to="/login" className="btn btn-primary btn-sm">
              <span>Start Journey</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="landing-hero container">
        <div className="fade-in-up landing-hero-inner">
          <h1 className="landing-hero-title">
            A calmer mind, <br />
            built one day at a time.
          </h1>

          <p className="landing-hero-subtitle">
            eBondhu is a private, disciplined workspace designed to help you take back control of your life.
            Break down long-term goals into daily targets, build focus, and construct your future piece by piece.
          </p>

          <div className="hero-cta-row">
            <Link to="/login" className="btn btn-primary btn-lg">
              <span>Start Your Journey</span>
              <ArrowRight size={18} />
            </Link>
            <a href="#features" className="btn btn-ghost btn-lg">
              Explore the tools
            </a>
          </div>

          <div className="hero-value-props">
            {valueProps.map((vp) => (
              <div key={vp.label} className="value-prop">
                <span className="value-prop-icon">{vp.icon}</span>
                <span>{vp.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Dashboard preview card */}
        <div className="hero-preview fade-in-up">
          <div className="hero-preview-window">
            <div className="hero-preview-chrome">
              <span className="dot dot-red" />
              <span className="dot dot-amber" />
              <span className="dot dot-green" />
              <span className="hero-preview-url">ebondhu.app / today</span>
            </div>
            <div className="hero-preview-body">
              <div className="preview-card preview-mood">
                <div className="preview-card-head">
                  <span className="preview-label">Mood</span>
                  <span className="preview-pill preview-pill-up">+12% this week</span>
                </div>
                <div className="preview-bars">
                  <span style={{ height: '38%' }} />
                  <span style={{ height: '55%' }} />
                  <span style={{ height: '42%' }} />
                  <span style={{ height: '70%' }} />
                  <span style={{ height: '60%' }} />
                  <span style={{ height: '84%' }} />
                  <span style={{ height: '76%' }} />
                </div>
              </div>
              <div className="preview-card preview-goal">
                <div className="preview-card-head">
                  <span className="preview-label">Today's goals</span>
                  <span className="preview-pill">3 of 5 done</span>
                </div>
                <ul className="preview-checklist">
                  <li><CheckCircle2 size={14} /> Morning walk</li>
                  <li><CheckCircle2 size={14} /> Journal entry</li>
                  <li><CheckCircle2 size={14} /> 25-min focus block</li>
                </ul>
              </div>
              <div className="preview-card preview-breathe">
                <div className="preview-card-head">
                  <span className="preview-label">Breathe</span>
                  <span className="preview-pill preview-pill-accent">Box · 4·4·4·4</span>
                </div>
                <div className="preview-breath-ring" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Bar */}
      <section className="stats-bar">
        <div className="container stats-grid">
          {stats.map((s) => (
            <div key={s.label} className="stats-item">
              <h2 className="stats-value">{s.value}</h2>
              <p className="stats-label">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="container landing-section">
        <div className="section-heading">
          <span className="section-eyebrow">The toolkit</span>
          <h2 className="section-title">Everything you need to <span className="gradient-text">show up for yourself</span></h2>
          <p className="section-subtitle">
            Nine focused tools, one calm workspace. Track emotions, organize goals, journal
            gratitude, and reset with guided breathing — all in a single dashboard.
          </p>
        </div>

        <div className="features-grid">
          {features.map((feat) => (
            <article key={feat.title} className="glass-card feature-card">
              <div className="feature-card-top">
                <div className="feature-icon-wrapper feature-icon-tile">
                  {feat.icon}
                </div>
                <span className="feature-tag">{feat.tag}</span>
              </div>
              <h3 className="feature-title">{feat.title}</h3>
              <p className="feature-desc">{feat.desc}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Interactive Assessment Demo Section */}
      <section className="assessment-band">
        <div className="container assessment-band-inner">
          <div className="section-heading">
            <span className="section-eyebrow">Try it now</span>
            <h2 className="section-title">Take a quick <span className="gradient-text">emotional check-in</span></h2>
            <p className="section-subtitle">
              A two-minute wellbeing snapshot. No sign-up, no data saved — just a feel for how
              eBondhu works.
            </p>
          </div>

          <div className="glass-card assessment-shell">
            <div className="assessment-progress">
              <div
                className="assessment-progress-fill"
                style={{ width: `${((assessmentIndex + (assessmentComplete ? 1 : 0)) / assessmentQuestions.length) * 100}%` }}
              />
            </div>

            {!assessmentComplete ? (
              <div className="assessment-stage">
                <div className="assessment-meta">
                  <span>Question {assessmentIndex + 1} of {assessmentQuestions.length}</span>
                  <span className="assessment-meta-tag">
                    <Target size={12} /> {assessmentQuestions[assessmentIndex].label}
                  </span>
                </div>
                <h3 className="assessment-question">
                  {assessmentQuestions[assessmentIndex].question}
                </h3>

                <div className="scale-options">
                  {[1, 2, 3, 4, 5].map((val, oIdx) => {
                    const labels = ['Very Low', 'Low', 'Moderate', 'High', 'Very High'];
                    return (
                      <button
                        key={oIdx}
                        type="button"
                        className="scale-option"
                        onClick={() => handleAssessmentAnswer(val - 1)}
                      >
                        <span className="scale-option-num">{val}</span>
                        <span className="scale-option-label">{labels[oIdx]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              (() => {
                const cat = getAssessmentCategory(assessmentScore);
                const moodMap = {
                  'Thriving': 'happy',
                  'Doing Well': 'content',
                  'Managing': 'neutral',
                  'Needs Attention': 'concerned',
                  'Critical': 'worried'
                };
                const cMood = moodMap[cat.cat] || 'neutral';
                const cAnim = cMood === 'happy' ? 'celebrate' : cMood === 'concerned' || cMood === 'worried' ? 'think' : 'breathe';
                return (
                  <div className="assessment-stage assessment-result" style={{ textAlign: 'center' }}>
                    <CompanionAvatar
                      size="lg"
                      mood={cMood}
                      animation={cAnim}
                      glow={true}
                      style={{ marginInline: 'auto', marginBottom: '1rem' }}
                    />
                    <div className="result-badge" style={{ marginInline: 'auto' }}>
                      <Clock size={14} />
                      <span>Completed in under a minute</span>
                    </div>
                    <h3 className="result-title">
                      Your snapshot: <span className={`result-category-badge status-${cat.statusKey}`}>{cat.cat}</span>
                    </h3>
                    <p className="result-desc">
                      {cat.desc}
                    </p>
                    <div className="result-score">
                      <span className="result-score-value">{assessmentScore}</span>
                      <span className="result-score-max">/ 20</span>
                      <span className="result-score-divider" aria-hidden="true" />
                      <span className="result-score-label">Total wellbeing score</span>
                    </div>
                    <div className="result-actions" style={{ justifyContent: 'center' }}>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => {
                          setAssessmentIndex(0);
                          setAssessmentScore(0);
                          setAssessmentComplete(false);
                        }}
                      >
                        Retake demo
                      </button>
                      <Link to="/login" className="btn btn-primary">
                        <span>Save my profile</span>
                        <ArrowRight size={16} />
                      </Link>
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        </div>
      </section>

      {/* Companion Automated Spotlight Showcase */}
      <section className="container landing-section">
        <div className="companion-spotlight">
          <div className="companion-spotlight-grid">
            <div className="companion-spotlight-left">
              <CompanionAvatar
                size="hero"
                mood={currentSpotlight.id}
                animation={currentSpotlight.anim}
                glow={true}
              />
              <div className="companion-spotlight-bubble">
                <p>{currentSpotlight.quote}</p>
              </div>
            </div>
            <div className="companion-spotlight-right">
              <h2 className="section-title" style={{ fontSize: '1.9rem', marginBottom: '0.75rem', fontWeight: 700 }}>
                Meet eBondhu, your 24/7 companion
              </h2>
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.65, fontSize: '0.95rem', marginBottom: '0.5rem' }}>
                A personal companion who receives a custom name during onboarding, dynamically adapts to your mood check-ins, cheers your streak, and stays alongside you across every page.
              </p>

              {/* Automated state progress bar */}
              <div className="companion-state-bar">
                {SPOTLIGHT_STATES.map((st, i) => (
                  <button
                    key={st.id}
                    type="button"
                    className={`companion-state-step ${spotlightIdx === i ? 'is-active' : ''}`}
                    onClick={() => setSpotlightIdx(i)}
                    title={`Click to preview ${st.label} state`}
                  >
                    <div className="companion-state-track">
                      <div className="companion-state-fill" />
                    </div>
                    <span className="companion-state-label">{st.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Bottom Section */}
      <section className="container landing-section cta-section-wrap">
        <div className="cta-banner">
          <div className="cta-banner-glow" aria-hidden="true" />
          <div className="cta-banner-content">
            <span className="section-eyebrow cta-eyebrow">Open & Free for Everyone</span>
            <h2 className="cta-title">Reclaim your focus. Rebuild your routine.</h2>
            <p className="cta-subtitle">
              Take back control of your life through disciplined daily action. Outline your long-term goals, execute them piece by piece, and turn daily consistency into meaningful growth.
            </p>
            <div className="cta-actions">
              <Link to="/login" className="btn btn-cta-primary btn-lg">
                <span>Begin Your Journey</span>
                <ArrowRight size={18} />
              </Link>
              <div className="cta-note">
                <CheckCircle2 size={15} style={{ color: '#5eead4' }} />
                <span>100% Free & Open Access · Fully Private & Secure</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="landing-footer">
        <div className="container landing-footer-inner">
          <div className="landing-footer-brand">
            <div className="sidebar-logo" style={{ padding: 0 }}>
              <span className="gradient-text">eBondhu</span>
              <span style={{ fontSize: '0.85rem', color: 'var(--primary-400)', fontWeight: 500, marginLeft: '0.35rem' }}>wellbeing</span>
            </div>
            <p className="footer-tagline">Always by your side — a calm companion for everyday mental health.</p>
          </div>
          <div className="landing-footer-cols">
            <div>
              <h4 className="footer-heading">Crisis Support</h4>
              <p className="footer-line">Kaan Pete Roi: <strong>16789</strong></p>
              <p className="footer-line">Emergency Line: <strong>09612000000</strong></p>
            </div>
            <div>
              <h4 className="footer-heading">Project</h4>
              <p className="footer-line">Software Development Demo</p>
              <p className="footer-line">University Course</p>
            </div>
          </div>
        </div>
        <div className="container landing-footer-bottom">
          <span>© {new Date().getFullYear()} eBondhu. Crafted with care.</span>
        </div>
      </footer>
    </div>
  );
}

export default Landing;
