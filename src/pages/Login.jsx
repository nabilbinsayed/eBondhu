import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { User, Mail, ShieldCheck, ArrowLeft } from 'lucide-react';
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
        <div className="login-mascot-wrapper">
          <img 
            src={mascotImg} 
            alt="Bondhu Mascot" 
            className="login-mascot-img"
          />
        </div>

        <div className="login-logo">
          <span className="gradient-text">eBondhu</span>
        </div>
        <p className="login-subtitle">Your daily mental wellbeing companion</p>

        {error && (
          <div className="login-error-banner">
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
                className="login-google-img"
              />
              <span>Sign In with Google</span>
            </button>
          ) : (
            <div className="login-google-expanded">
              <span className="form-label">Google Account Email</span>
              <div className="login-google-input-row">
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
                type="button"
                onClick={() => setShowGoogleInput(false)}
                className="login-back-btn"
              >
                <ArrowLeft size={14} />
                <span>Back</span>
              </button>
            </div>
          )}

          {/* Divider */}
          <div className="login-divider">
            <hr className="login-divider-line" />
            <span className="login-divider-text">OR USE DEVELOPER BYPASS</span>
            <hr className="login-divider-line" />
          </div>

          {/* Developer Bypass Form */}
          <form onSubmit={handleDeveloperLogin} className="dev-login-form login-dev-form">
            <div className="form-group">
              <label className="form-label" htmlFor="dev-name-input">Your Name</label>
              <div className="login-field-icon-wrapper">
                <User size={16} className="login-field-icon" />
                <input 
                  type="text" 
                  id="dev-name-input" 
                  className="form-input login-field-with-icon" 
                  placeholder="Enter your name" 
                  value={devName}
                  onChange={(e) => setDevName(e.target.value)}
                  disabled={loading}
                />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: '1.5rem' }}>
              <label className="form-label" htmlFor="dev-email-input">Email Address</label>
              <div className="login-field-icon-wrapper">
                <Mail size={16} className="login-field-icon" />
                <input 
                  type="email" 
                  id="dev-email-input" 
                  className="form-input login-field-with-icon" 
                  placeholder="name@domain.com" 
                  value={devEmail}
                  onChange={(e) => setDevEmail(e.target.value)}
                  disabled={loading}
                />
              </div>
            </div>

            <button 
              type="submit" 
              className="btn btn-secondary" 
              style={{ width: '100%' }}
              disabled={loading}
            >
              <ShieldCheck size={18} />
              <span>{loading ? 'Logging in...' : 'Developer Login'}</span>
            </button>
          </form>
        </div>

        <p className="login-footnote">
          By logging in, your data will be securely isolated in your local SQLite database folder.
        </p>
      </div>
    </div>
  );
}
export default Login;
