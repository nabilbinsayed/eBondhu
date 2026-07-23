import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import {
  ASSESSMENT_QUESTIONS as questions,
  ANSWER_SCALE,
  scoreAnswers,
  getCategory as getAssessmentCategory
} from '../utils/assessment';
import { INTAKE_DOMAINS, INTAKE_SCALE } from '../utils/intakeQuestions';
import { Target, CheckCircle2, ChevronRight, Sparkles } from 'lucide-react';
import mascotImg from '../assets/bondhu_mascot.png';

const TOTAL_STEPS = 5;

export function Onboarding() {
  const { user, updateProfile } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  // States
  const [name, setName] = useState(user ? user.name : '');
  const [answers, setAnswers] = useState(new Array(questions.length).fill(-1));
  const [lifeGoal, setLifeGoal] = useState('');
  // Broad intake: 8 wellbeing domains (0–4 scale, -1 = unanswered)
  const [intakeAnswers, setIntakeAnswers] = useState(
    () => Object.fromEntries(INTAKE_DOMAINS.map(d => [d.key, -1]))
  );

  const { score } = scoreAnswers(answers);

  const handleNextStep = () => {
    if (step === 1) {
      if (!name.trim()) return;
      updateProfile({ name: name.trim() });
      setStep(2);
    } else if (step === 2) {
      if (answers.includes(-1)) return;
      setStep(3);
    } else if (step === 3) {
      if (!lifeGoal.trim()) return;
      setStep(4);
    } else if (step === 4) {
      setStep(5);
    }
  };

  const intakeComplete = INTAKE_DOMAINS.every(d => intakeAnswers[d.key] !== -1);

  const handleFinishOnboarding = async () => {
    setLoading(true);
    try {
      // 1. Submit wellbeing assessment
      const { score } = scoreAnswers(answers);
      const categoryObj = getAssessmentCategory(score);

      await api.post('/api/assessments', {
        score,
        category: categoryObj.cat,
        answers
      });

      // 2. Submit initial Life Goal
      const goalId = 'goal-' + Date.now();
      await api.post('/api/goals', {
        id: goalId,
        title: lifeGoal.trim(),
        type: 'life'
      });

      // 3. Persist the broad intake profile so the question engine can pick
      //    the right daily micro-questions from day one. Guarded with a flag
      //    so a half-finished intake still saves whatever we have.
      try {
        const profilePayload = Object.fromEntries(
          Object.entries(intakeAnswers).filter(([, v]) => v !== -1)
        );
        if (Object.keys(profilePayload).length > 0) {
          await api.put('/api/profile', profilePayload);
        }
      } catch (profileErr) {
        // Non-fatal — onboarding can still complete without the profile.
        console.warn('Intake profile save failed:', profileErr);
      }

      // 4. Complete onboarding
      await updateProfile({ onboarding_complete: 1 });

      // 5. Redirect
      navigate('/dashboard');
    } catch (err) {
      console.error('Onboarding submittal failed:', err);
    } finally {
      setLoading(false);
    }
  };

  const categoryResult = getAssessmentCategory(score);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-deep)', padding: '2rem 1rem' }}>
      <div className="onboarding-container glass-card fade-in-up">
        {/* Step Indicator */}
        <div className="onboarding-progress">
          {Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1).map((s) => (
            <div key={s} className={`progress-dot ${step === s ? 'active' : ''}`} />
          ))}
        </div>

        {/* STEP 1: Name collection */}
        {step === 1 && (
          <div style={{ textAlign: 'center' }}>
            <img 
              src={mascotImg} 
              alt="Mascot Welcome" 
              style={{ width: '80px', height: '80px', marginInline: 'auto', marginBottom: '1.5rem', animation: 'float 3s ease-in-out infinite alternate' }} 
            />
            <h2 style={{ fontSize: '1.8rem', fontWeight: 800, marginBottom: '0.5rem' }}>Welcome to eBondhu!</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>
              I'm Bondhu. I'm here to support you on your wellbeing path. What should I call you?
            </p>

            <div className="form-group" style={{ maxWidth: '360px', marginInline: 'auto', textAlign: 'left', marginBottom: '2rem' }}>
              <label className="form-label" htmlFor="user-name-onboard">Your Preferred Name</label>
              <input 
                type="text" 
                id="user-name-onboard" 
                className="form-input" 
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Nabil"
                required
              />
            </div>

            <button 
              className="btn btn-primary" 
              style={{ gap: '0.5rem' }} 
              onClick={handleNextStep}
              disabled={!name.trim()}
            >
              <span>Meet Bondhu</span>
              <ChevronRight size={18} />
            </button>
          </div>
        )}

        {/* STEP 2: Wellbeing Check-in */}
        {step === 2 && (
          <div>
            <h2 style={{ fontSize: '1.6rem', fontWeight: 800, textAlign: 'center', marginBottom: '0.5rem' }}>
              Let's do a quick Check-in
            </h2>
            <p style={{ color: 'var(--text-secondary)', textAlign: 'center', marginBottom: '2rem', fontSize: '0.9rem' }}>
              To better support you, how would you rate your day so far? Select an option for each question.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {questions.map((q, idx) => (
                <div key={idx} className="assessment-question">
                  <h4 style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
                    {idx + 1}. {q.question}
                  </h4>
                  <div className="assessment-options">
                    {ANSWER_SCALE.map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        className={`assessment-option ${answers[idx] === opt.val ? 'selected' : ''}`}
                        onClick={() => {
                          const nextAnswers = [...answers];
                          nextAnswers[idx] = opt.val;
                          setAnswers(nextAnswers);
                        }}
                        aria-pressed={answers[idx] === opt.val}
                      >
                        <span className="assessment-emoji">{opt.emoji}</span>
                        <span className="assessment-label">{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2.5rem' }}>
              <button className="btn btn-secondary" onClick={() => setStep(1)}>Back</button>
              <button 
                className="btn btn-primary" 
                onClick={handleNextStep}
                disabled={answers.includes(-1)}
              >
                <span>Continue</span>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Goals Setup */}
        {step === 3 && (
          <div style={{ textAlign: 'center' }}>
            <div className="feature-icon-wrapper" style={{ backgroundColor: 'var(--accent-400)', marginInline: 'auto', marginBottom: '1.5rem', color: 'white' }}>
              <Target size={24} />
            </div>
            <h2 style={{ fontSize: '1.6rem', fontWeight: 800, marginBottom: '0.5rem' }}>Set your first Life Goal</h2>
            <p style={{ color: 'var(--text-secondary)', maxWidth: '480px', marginInline: 'auto', marginBottom: '2rem', fontSize: '0.9rem' }}>
              eBondhu is structured to help you accomplish life ambitions by breaking them into weekly and daily tasks. What's a major focus you'd like to work on right now?
            </p>

            <div className="form-group" style={{ maxWidth: '440px', marginInline: 'auto', textAlign: 'left', marginBottom: '2.5rem' }}>
              <label className="form-label" htmlFor="life-goal-input">Your Life Goal</label>
              <input 
                type="text" 
                id="life-goal-input" 
                className="form-input" 
                value={lifeGoal}
                onChange={(e) => setLifeGoal(e.target.value)}
                placeholder="e.g. Complete university course projects successfully"
                required
              />
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.4rem', display: 'block' }}>
                Tip: Keep it broad and meaningful. You can break this down on your planner later.
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <button className="btn btn-secondary" onClick={() => setStep(2)}>Back</button>
              <button 
                className="btn btn-primary" 
                onClick={handleNextStep}
                disabled={!lifeGoal.trim()}
              >
                <span>Continue</span>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: Initial Score Summary */}
        {step === 4 && (
          <div style={{ textAlign: 'center' }}>
            <img 
              src={mascotImg} 
              alt="Mascot Summary" 
              style={{ width: '80px', height: '80px', marginInline: 'auto', marginBottom: '1.5rem', animation: 'float 2.5s ease-in-out infinite alternate' }} 
            />
            <h2 style={{ fontSize: '1.8rem', fontWeight: 800, marginBottom: '0.5rem' }}>All set, {name}!</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>
              Based on your initial check-in, here is your mental wellbeing dashboard starting profile:
            </p>

            <div style={{ background: 'var(--bg-surface)', padding: '1.5rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--glass-border)', maxWidth: '440px', marginInline: 'auto', marginBottom: '2.5rem' }}>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.25rem' }}>
                Initial Score
              </div>
              <h3 style={{ fontSize: '2rem', fontWeight: 900, color: 'var(--primary-500)', marginBottom: '0.5rem' }}>
                {score} / 20
              </h3>
              <div style={{ display: 'inline-block', padding: '0.3rem 1rem', borderRadius: 'var(--radius-full)', background: 'var(--glass-heavy)', border: '1px solid var(--glass-border)', fontSize: '0.9rem', fontWeight: 700, color: 'var(--primary-500)', marginBottom: '1rem' }}>
                {categoryResult.cat}
              </div>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                {categoryResult.desc}
              </p>
            </div>

            <button
              className="btn btn-primary btn-lg"
              style={{ gap: '0.5rem', width: '100%', maxWidth: '300px' }}
              onClick={handleNextStep}
              disabled={loading}
            >
              <span>{loading ? 'Setting up...' : 'Tell me a bit more'}</span>
              <ChevronRight size={18} />
            </button>
          </div>
        )}

        {/* STEP 5: Broad intake — eight wellbeing domains. Drives the daily
            adaptive check-in's priority. Pre-fills from `intakeAnswers` so the
            user can revisit and edit. Skip-later is intentionally unavailable
            because without this data the daily check-in can't personalise. */}
        {step === 5 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <Sparkles size={20} color="var(--primary-500)" />
              <h2 style={{ fontSize: '1.6rem', fontWeight: 800, textAlign: 'center' }}>
                Tell Bondhu where you stand
              </h2>
            </div>
            <p style={{ color: 'var(--text-secondary)', textAlign: 'center', marginBottom: '1.75rem', fontSize: '0.9rem' }}>
              Eight quick sliders so I can choose the right daily questions and the right features for you. Nothing clinical — just a snapshot.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {INTAKE_DOMAINS.map((d) => (
                <div key={d.key} className="assessment-question">
                  <h4 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                    {d.question}
                  </h4>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>
                    {d.help}
                  </p>
                  <div className="assessment-options">
                    {INTAKE_SCALE.map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        className={`assessment-option ${intakeAnswers[d.key] === opt.val ? 'selected' : ''}`}
                        onClick={() => {
                          setIntakeAnswers(prev => ({ ...prev, [d.key]: opt.val }));
                        }}
                        title={`${opt.label} — ${d.low} → ${d.high}`}
                        aria-pressed={intakeAnswers[d.key] === opt.val}
                      >
                        <span className="assessment-label">{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2.5rem' }}>
              <button className="btn btn-secondary" onClick={() => setStep(4)}>Back</button>
              <button
                className="btn btn-primary btn-lg"
                style={{ gap: '0.5rem' }}
                onClick={handleFinishOnboarding}
                disabled={loading || !intakeComplete}
                title={intakeComplete ? '' : 'Answer every domain to finish onboarding'}
              >
                <CheckCircle2 size={18} />
                <span>{loading ? 'Setting up...' : 'Finish onboarding'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
export default Onboarding;
