import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { User, Mail, ShieldCheck } from 'lucide-react';
import mascotImg from '../assets/bondhu_mascot.png';

export function Login() {
  const { loginWithGoogle, loginAsDeveloper } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Form states
  const [devName, setDevName] = useState('');
  const [devEmail, setDevEmail] = useState('');
  const [googleEmail, setGoogleEmail] = useState('friend@gmail.com');
  const [showGoogleInput, setShowGoogleInput] = useState(false);

  const handleDeveloperLogin = async (e) => {
    e.preventDefault();
    if (!devName || !devEmail) {
      setError('Please fill in both Name and Email fields.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const user = await loginAsDeveloper(devName, devEmail);
      if (user.onboarding_complete === 1) {
        navigate('/dashboard');
      } else {
        navigate('/onboarding');
      }
    } catch (err) {
      setError(err.message || 'Developer login failed');
      setLoading(false);
    }
  };

  const handleGoogleSimulate = async () => {
    if (!googleEmail || !googleEmail.includes('@')) {
      setError('Please provide a valid Gmail/Google email.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      // Send a simulated token format to represent client-side google auth
      const token = `simulated-google-${googleEmail}`;
      const user = await loginWithGoogle(token);
      if (user.onboarding_complete === 1) {
        navigate('/dashboard');
      } else {
        navigate('/onboarding');
      }
    } catch (err) {
      setError(err.message || 'Google Auth simulation failed');
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card glass-card fade-in-up">
        {/* Mascot Greeting */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}>
          <img 
            src={mascotImg} 
            alt="Bondhu Mascot" 
            style={{ width: '72px', height: '72px', objectFit: 'contain', animation: 'float 3s ease-in-out infinite alternate' }} 
          />
        </div>

        <div className="login-logo">
          <span className="gradient-text">eBondhu</span>
        </div>
        <p className="login-subtitle">Your daily mental wellbeing companion</p>

        {error && (
          <div style={{ padding: '0.75rem 1rem', backgroundColor: 'var(--danger-glow)', color: 'var(--danger)', borderRadius: 'var(--radius-md)', fontSize: '0.85rem', marginBottom: '1.5rem', fontWeight: 500, textAlign: 'left', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
            {error}
          </div>
        )}

        <div className="login-buttons">
          {/* Simulated Google Sign-In */}
          {!showGoogleInput ? (
            <button 
              className="google-btn" 
              onClick={() => setShowGoogleInput(true)}
              disabled={loading}
            >
              <img 
                src="https://developers.google.com/identity/images/g-logo.png" 
                alt="Google G" 
                style={{ width: '18px', height: '18px' }} 
              />
              <span>Sign In with Google</span>
            </button>
          ) : (
            <div style={{ background: 'var(--bg-surface)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--glass-border)', textAlign: 'left' }}>
              <span className="form-label">Google Account Email</span>
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                <input 
                  type="email" 
                  className="form-input" 
                  value={googleEmail}
                  onChange={(e) => setGoogleEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  style={{ flex: 1 }}
                />
                <button 
                  className="btn btn-primary btn-sm" 
                  onClick={handleGoogleSimulate}
                  disabled={loading}
                >
                  Confirm
                </button>
              </div>
              <button 
                onClick={() => setShowGoogleInput(false)}
                style={{ fontSize: '0.75rem', color: 'var(--text-muted)', cursor: 'pointer', background: 'none' }}
              >
                ← Back
              </button>
            </div>
          )}

          {/* Divider */}
          <div style={{ display: 'flex', alignItems: 'center', marginBlock: '1rem', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
            <hr style={{ flex: 1, border: 'none', borderTop: '1px solid var(--glass-border)' }} />
            <span style={{ paddingInline: '0.75rem', fontWeight: 500 }}>OR USE DEVELOPER BYPASS</span>
            <hr style={{ flex: 1, border: 'none', borderTop: '1px solid var(--glass-border)' }} />
          </div>

          {/* Developer Bypass Form */}
          <form onSubmit={handleDeveloperLogin} className="dev-login-form" style={{ marginTop: 0, paddingTop: 0, border: 'none' }}>
            <div className="form-group">
              <label className="form-label" htmlFor="dev-name-input">Your Name</label>
              <div style={{ position: 'relative' }}>
                <User size={16} style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input 
                  type="text" 
                  id="dev-name-input" 
                  className="form-input" 
                  placeholder="Enter your name" 
                  style={{ paddingLeft: '2.5rem' }}
                  value={devName}
                  onChange={(e) => setDevName(e.target.value)}
                  disabled={loading}
                />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: '1.5rem' }}>
              <label className="form-label" htmlFor="dev-email-input">Email Address</label>
              <div style={{ position: 'relative' }}>
                <Mail size={16} style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input 
                  type="email" 
                  id="dev-email-input" 
                  className="form-input" 
                  placeholder="name@domain.com" 
                  style={{ paddingLeft: '2.5rem' }}
                  value={devEmail}
                  onChange={(e) => setDevEmail(e.target.value)}
                  disabled={loading}
                />
              </div>
            </div>

            <button 
              type="submit" 
              className="btn btn-secondary" 
              style={{ width: '100%', gap: '0.5rem' }}
              disabled={loading}
            >
              <ShieldCheck size={18} />
              <span>{loading ? 'Logging in...' : 'Developer Login'}</span>
            </button>
          </form>
        </div>

        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2rem' }}>
          By logging in, your data will be securely isolated in your local SQLite database folder.
        </p>
      </div>
    </div>
  );
}
export default Login;
