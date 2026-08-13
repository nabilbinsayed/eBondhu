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
import { Target, CheckCircle2, ChevronRight, Sparkles, Calendar, User, Clock, Flame } from 'lucide-react';
import mascotImg from '../assets/bondhu_mascot.png';

const TOTAL_STEPS = 9;

export function Onboarding() {
  const { user, updateProfile } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  // States for Steps 1 & 2: Name, Companion Name
  const [name, setName] = useState(user ? user.name : '');
  const [mascotName, setMascotName] = useState('Bondhu');
  const [nameFocused, setNameFocused] = useState(false);

  // Step 3: About You
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('Prefer not to say');

  // States for Step 3: Assessment
  const [answers, setAnswers] = useState(new Array(questions.length).fill(-1));

  // States for Steps 5, 6, 7: Goal hierarchy
  const [lifeGoal, setLifeGoal] = useState('Graduate with excellence and build a meaningful career');
  const [weeklyGoal, setWeeklyGoal] = useState('Study at least 20 hours this week');
  const [dailyTask, setDailyTask] = useState('Review lecture notes for 2 hours');
  const [pomodoroTarget, setPomodoroTarget] = useState(2);

  // Broad intake (Step 8): 8 wellbeing domains (0–4 scale, -1 = unanswered)
  const [intakeAnswers, setIntakeAnswers] = useState(
    () => Object.fromEntries(INTAKE_DOMAINS.map(d => [d.key, -1]))
  );

  const { score } = scoreAnswers(answers);
  const categoryResult = getAssessmentCategory(score);

  const handleNextStep = () => {
    if (step === 1) {
      if (!name.trim()) return;
      updateProfile({ name: name.trim() });
      setStep(2);
    } else if (step === 2) {
      // Persist companion name (non-blocking; default 'Bondhu' if left empty)
      const finalName = mascotName.trim() || 'Bondhu';
      setMascotName(finalName);
      updateProfile({ mascot_name: finalName }).catch(() => {});
      setStep(3);
    } else if (step === 3) {
      setStep(4);
    } else if (step === 4) {
      if (answers.includes(-1)) return;
      setStep(5);
    } else if (step === 5) {
      setStep(6);
    } else if (step === 6) {
      if (!lifeGoal.trim()) return;
      setStep(7);
    } else if (step === 7) {
      if (!weeklyGoal.trim()) return;
      setStep(8);
    } else if (step === 8) {
      if (!dailyTask.trim()) return;
      setStep(9);
    }
  };

  const handlePrevStep = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };

  const intakeComplete = INTAKE_DOMAINS.every(d => intakeAnswers[d.key] !== -1);

  const handleFinishOnboarding = async () => {
    setLoading(true);
    try {
      // 1. Submit wellbeing assessment
      const { score: calcScore } = scoreAnswers(answers);
      const categoryObj = getAssessmentCategory(calcScore);

      await api.post('/api/assessments', {
        score: calcScore,
        category: categoryObj.cat,
        answers
      }).catch(err => console.warn('Assessment save warning:', err));

      // 2. Submit initial Goal Hierarchy (Life -> Weekly -> Daily)
      const lifeGoalId = 'goal-life-' + Date.now();
      await api.post('/api/goals', {
        id: lifeGoalId,
        title: lifeGoal.trim(),
        type: 'life'
      }).catch(err => console.warn('Life goal save warning:', err));

      const weeklyGoalId = 'goal-weekly-' + Date.now();
      await api.post('/api/goals', {
        id: weeklyGoalId,
        title: weeklyGoal.trim(),
        type: 'weekly',
        parent_id: lifeGoalId
      }).catch(err => console.warn('Weekly goal save warning:', err));

      const dailyGoalId = 'goal-daily-' + Date.now();
      await api.post('/api/goals', {
        id: dailyGoalId,
        title: dailyTask.trim(),
        type: 'daily',
        parent_id: weeklyGoalId,
        pomodoro_sessions_target: Number(pomodoroTarget) || 0
      }).catch(err => console.warn('Daily goal save warning:', err));

      // 3. Persist profile & intake answers
      try {
        const profilePayload = Object.fromEntries(
          Object.entries(intakeAnswers).filter(([, v]) => v !== -1)
        );
        profilePayload.dob = dob;
        profilePayload.gender = gender;
        await api.put('/api/profile', profilePayload);
      } catch (profileErr) {
        console.warn('Intake profile save failed:', profileErr);
      }

      // 4. Complete onboarding (mascot_name already saved in step 2)
      await updateProfile({ onboarding_complete: 1 });
      sessionStorage.setItem('justFinishedOnboarding', 'true');

      // 5. Redirect to new Onboarding Tour
      navigate('/onboarding/tour');
    } catch (err) {
      console.error('Onboarding submittal failed:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-deep)', padding: '2rem 1rem' }}>
      <div className="onboarding-container glass-card fade-in-up" style={{ width: '100%', maxWidth: '640px' }}>
        {/* Step Indicator */}
        <div className="onboarding-progress">
          {Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1).map((s) => (
            <div key={s} className={`progress-dot ${step === s ? 'active' : ''}`} title={`Step ${s}`} />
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

        {/* STEP 2: Name your companion */}
        {step === 2 && (
          <div style={{ textAlign: 'center' }}>
            <img
              src={mascotImg}
              alt="Your companion"
              style={{
                width: '100px',
                height: '100px',
                marginInline: 'auto',
                marginBottom: '1.5rem',
                animation: `float 3s ease-in-out infinite alternate${nameFocused ? ', companionHeadTilt 1s ease-in-out infinite alternate' : ''}`,
                transition: 'transform 0.3s var(--ease-out)',
                transform: nameFocused ? 'rotate(8deg)' : 'rotate(0deg)',
              }}
            />
            <h2 style={{ fontSize: '1.8rem', fontWeight: 800, marginBottom: '0.5rem' }}>
              Every friend needs a name
            </h2>
            <p style={{ color: 'var(--text-secondary)', maxWidth: '420px', marginInline: 'auto', marginBottom: '2rem', fontSize: '0.9rem', lineHeight: 1.6 }}>
              This is your personal companion — they&apos;ll cheer you on, check in, and grow with
              you. What would you like to call them?
            </p>

            <div
              className="form-group"
              style={{ maxWidth: '320px', marginInline: 'auto', textAlign: 'left', marginBottom: '2rem' }}
            >
              <label className="form-label" htmlFor="mascot-name-input">
                Companion name
              </label>
              <input
                type="text"
                id="mascot-name-input"
                className="form-input"
                value={mascotName}
                maxLength={40}
                onChange={(e) => setMascotName(e.target.value)}
                onFocus={() => setNameFocused(true)}
                onBlur={() => setNameFocused(false)}
                placeholder="e.g. Bondhu, Milo, Luna…"
                style={{ textAlign: 'center', fontSize: '1.1rem', fontWeight: 600, letterSpacing: '0.01em' }}
              />
              <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '0.4rem', display: 'block' }}>
                Default is &quot;Bondhu&quot; (the Bangla word for friend). You can always change this later.
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <button className="btn btn-secondary" onClick={handlePrevStep}>Back</button>
              <button className="btn btn-primary" style={{ gap: '0.5rem' }} onClick={handleNextStep}>
                <span>Nice to meet you, {mascotName.trim() || 'Bondhu'}!</span>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: About You (DOB + Gender) — was Step 2 */}
        {step === 3 && (
          <div style={{ textAlign: 'center' }}>
            <div className="feature-icon-wrapper" style={{ backgroundColor: 'var(--primary-500)', marginInline: 'auto', marginBottom: '1.5rem', color: 'white' }}>
              <User size={24} />
            </div>
            <h2 style={{ fontSize: '1.6rem', fontWeight: 800, marginBottom: '0.5rem' }}>A Bit About You</h2>
            <p style={{ color: 'var(--text-secondary)', maxWidth: '440px', marginInline: 'auto', marginBottom: '2rem', fontSize: '0.9rem' }}>
              This helps us contextualize wellbeing insights and adapt daily check-in questions to your stage of life.
            </p>

            <div style={{ maxWidth: '380px', marginInline: 'auto', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '1.25rem', marginBottom: '2.5rem' }}>
              <div className="form-group">
                <label className="form-label" htmlFor="dob-input" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Calendar size={16} /> Date of Birth (Optional)
                </label>
                <input 
                  type="date" 
                  id="dob-input" 
                  className="form-input" 
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="gender-select">Gender Identity (Optional)</label>
                <select
                  id="gender-select"
                  className="form-input"
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                >
                  <option value="Prefer not to say">Prefer not to say</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Non-binary">Non-binary</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <button className="btn btn-secondary" onClick={handlePrevStep}>Back</button>
              <button className="btn btn-primary" onClick={handleNextStep}>
                <span>Continue</span>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: Wellbeing Check-in — was Step 3 */}
        {step === 4 && (
          <div>
            <h2 style={{ fontSize: '1.6rem', fontWeight: 800, textAlign: 'center', marginBottom: '0.5rem' }}>
              Wellbeing Check-in
            </h2>
            <p style={{ color: 'var(--text-secondary)', textAlign: 'center', marginBottom: '2rem', fontSize: '0.9rem' }}>
              Select an option for each question to complete your initial assessment.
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
                        <span className="assessment-scale-num">{opt.num || opt.val + 1}</span>
                        <span className="assessment-label">{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2.5rem' }}>
              <button className="btn btn-secondary" onClick={handlePrevStep}>Back</button>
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

        {/* STEP 5: Initial Score Summary — was Step 4 */}
        {step === 5 && (
          <div style={{ textAlign: 'center' }}>
            <img 
              src={mascotImg} 
              alt="Mascot Summary" 
              style={{ width: '80px', height: '80px', marginInline: 'auto', marginBottom: '1.5rem', animation: 'float 2.5s ease-in-out infinite alternate' }} 
            />
            <h2 style={{ fontSize: '1.8rem', fontWeight: 800, marginBottom: '0.5rem' }}>Welcome aboard, {name}!</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>
              Based on your initial responses, here is your starting wellbeing profile:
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

            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <button className="btn btn-secondary" onClick={handlePrevStep}>Back</button>
              <button
                className="btn btn-primary"
                style={{ gap: '0.5rem' }}
                onClick={handleNextStep}
              >
                <span>Setup Your Goal Hierarchy</span>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 6: Set Your Long Term Goal — was Step 5 */}
        {step === 6 && (
          <div style={{ textAlign: 'center' }}>
            <div className="feature-icon-wrapper" style={{ backgroundColor: 'var(--accent-400)', marginInline: 'auto', marginBottom: '1.5rem', color: 'white' }}>
              <Target size={24} />
            </div>
            <h2 style={{ fontSize: '1.6rem', fontWeight: 800, marginBottom: '0.5rem' }}>Set Your Long Term Goal</h2>
            <p style={{ color: 'var(--text-secondary)', maxWidth: '480px', marginInline: 'auto', marginBottom: '2rem', fontSize: '0.9rem' }}>
              eBondhu connects daily actions to your overarching aspirations. We've pre-filled an exemplary goal below—click continue to accept it or edit it in place.
            </p>

            <div className="form-group" style={{ maxWidth: '440px', marginInline: 'auto', textAlign: 'left', marginBottom: '2.5rem' }}>
              <label className="form-label" htmlFor="life-goal-input">Your Long Term Goal</label>
              <input 
                type="text" 
                id="life-goal-input" 
                className="form-input" 
                value={lifeGoal}
                onChange={(e) => setLifeGoal(e.target.value)}
                placeholder="e.g. Graduate with excellence and build a meaningful career"
                required
              />
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.4rem', display: 'block' }}>
                This sits at the top of your Goal Tree.
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <button className="btn btn-secondary" onClick={handlePrevStep}>Back</button>
              <button 
                className="btn btn-primary" 
                onClick={handleNextStep}
                disabled={!lifeGoal.trim()}
              >
                <span>Looks good, continue</span>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 7: Set a Weekly Goal — was Step 6 */}
        {step === 7 && (
          <div style={{ textAlign: 'center' }}>
            <div className="feature-icon-wrapper" style={{ backgroundColor: '#10b981', marginInline: 'auto', marginBottom: '1.5rem', color: 'white' }}>
              <Calendar size={24} />
            </div>
            <h2 style={{ fontSize: '1.6rem', fontWeight: 800, marginBottom: '0.5rem' }}>Set a Weekly Goal</h2>
            <p style={{ color: 'var(--text-secondary)', maxWidth: '480px', marginInline: 'auto', marginBottom: '2rem', fontSize: '0.9rem' }}>
              Weekly goals bridge long-term ambitions and daily work. What milestone will you aim for this week under your long-term goal?
            </p>

            <div className="form-group" style={{ maxWidth: '440px', marginInline: 'auto', textAlign: 'left', marginBottom: '2.5rem' }}>
              <label className="form-label" htmlFor="weekly-goal-input">Weekly Goal</label>
              <input 
                type="text" 
                id="weekly-goal-input" 
                className="form-input" 
                value={weeklyGoal}
                onChange={(e) => setWeeklyGoal(e.target.value)}
                placeholder="e.g. Study at least 20 hours this week"
                required
              />
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.4rem', display: 'block' }}>
                Parent goal: "{lifeGoal}"
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <button className="btn btn-secondary" onClick={handlePrevStep}>Back</button>
              <button 
                className="btn btn-primary" 
                onClick={handleNextStep}
                disabled={!weeklyGoal.trim()}
              >
                <span>Looks good, continue</span>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 8: Set a Daily Task + Pomodoro target — was Step 7 */}
        {step === 8 && (
          <div style={{ textAlign: 'center' }}>
            <div className="feature-icon-wrapper" style={{ backgroundColor: '#f59e0b', marginInline: 'auto', marginBottom: '1.5rem', color: 'white' }}>
              <Flame size={24} />
            </div>
            <h2 style={{ fontSize: '1.6rem', fontWeight: 800, marginBottom: '0.5rem' }}>Set a Daily Task</h2>
            <p style={{ color: 'var(--text-secondary)', maxWidth: '480px', marginInline: 'auto', marginBottom: '2rem', fontSize: '0.9rem' }}>
              Daily tasks can be linked directly to your Pomodoro focus timer so every 25-minute session counts toward your goal.
            </p>

            <div style={{ maxWidth: '440px', marginInline: 'auto', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '1.25rem', marginBottom: '2.5rem' }}>
              <div className="form-group">
                <label className="form-label" htmlFor="daily-task-input">Today's Task</label>
                <input 
                  type="text" 
                  id="daily-task-input" 
                  className="form-input" 
                  value={dailyTask}
                  onChange={(e) => setDailyTask(e.target.value)}
                  placeholder="e.g. Review lecture notes for 2 hours"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="pomodoro-target-input" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Clock size={16} /> Pomodoro Focus Sessions Target
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <input 
                    type="number" 
                    id="pomodoro-target-input" 
                    className="form-input" 
                    style={{ width: '100px' }}
                    min="0"
                    max="10"
                    value={pomodoroTarget}
                    onChange={(e) => setPomodoroTarget(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  />
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    {pomodoroTarget} sessions ({pomodoroTarget * 25} minutes of focus)
                  </span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <button className="btn btn-secondary" onClick={handlePrevStep}>Back</button>
              <button 
                className="btn btn-primary" 
                onClick={handleNextStep}
                disabled={!dailyTask.trim()}
              >
                <span>Save Goal Hierarchy</span>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 9: Broad intake — core wellbeing domains — was Step 8 */}
        {step === 9 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <Sparkles size={20} color="var(--primary-500)" />
              <h2 style={{ fontSize: '1.6rem', fontWeight: 800, textAlign: 'center' }}>
                Personalize Your Experience
              </h2>
            </div>
            <p style={{ color: 'var(--text-secondary)', textAlign: 'center', marginBottom: '1.75rem', fontSize: '0.9rem' }}>
              A few quick questions so we can personalize your daily experience and dashboard recommendations.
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
              <button className="btn btn-secondary" onClick={handlePrevStep}>Back</button>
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
