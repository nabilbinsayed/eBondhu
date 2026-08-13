import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { GoogleLogin } from '@react-oauth/google';
import { User, Mail, Lock, LogIn, UserPlus, ShieldCheck, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import mascotImg from '../assets/bondhu_mascot.png';

export function Login() {
  const { login, register, loginWithGoogle, loginAsDeveloper } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Mode: login or signup
  const [isSignUp, setIsSignUp] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Developer & Google states
  const [devName, setDevName] = useState('');
  const [devEmail, setDevEmail] = useState('');
  const [googleEmail, setGoogleEmail] = useState('friend@gmail.com');
  const [showSimulatedGoogle, setShowSimulatedGoogle] = useState(false);
  const [showDevForm, setShowDevForm] = useState(false);

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please fill in both email and password.');
      return;
    }
    if (isSignUp && !name) {
      setError('Please enter your full name.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const user = isSignUp
        ? await register(name, email, password)
        : await login(email, password);

      if (user.onboarding_complete === 1) {
        navigate('/dashboard');
      } else {
        navigate('/onboarding');
      }
    } catch (err) {
      setError(err.message || (isSignUp ? 'Registration failed. Please try again.' : 'Invalid email or password.'));
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    if (!credentialResponse.credential) {
      setError('Failed to receive Google ID token.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const user = await loginWithGoogle(credentialResponse.credential);
      if (user.onboarding_complete === 1) {
        navigate('/dashboard');
      } else {
        navigate('/onboarding');
      }
    } catch (err) {
      setError(err.message || 'Google authentication failed.');
      setLoading(false);
    }
  };

  const handleGoogleError = () => {
    setError('Google Sign-In was cancelled or failed.');
  };

  const handleDeveloperLogin = async (e) => {
    e.preventDefault();
    if (!devName || !devEmail) {
      setError('Please fill in both Name and Email fields for developer login.');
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
      setError(err.message || 'Developer login failed.');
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
      const token = `simulated-google-${googleEmail}`;
      const user = await loginWithGoogle(token);
      if (user.onboarding_complete === 1) {
        navigate('/dashboard');
      } else {
        navigate('/onboarding');
      }
    } catch (err) {
      setError(err.message || 'Google Auth simulation failed.');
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
          <div className="login-error-banner" role="alert">
            {error}
          </div>
        )}

        {/* Primary Auth Form: Email & Password */}
        <form onSubmit={handleAuthSubmit} className="login-buttons">
          {isSignUp && (
            <div className="form-group">
              <label className="form-label" htmlFor="auth-name-input">Full Name</label>
              <div className="login-field-icon-wrapper">
                <User size={16} className="login-field-icon" />
                <input 
                  type="text" 
                  id="auth-name-input" 
                  className="form-input login-field-with-icon" 
                  placeholder="e.g. Nabil Sayed" 
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={loading}
                  required
                />
              </div>
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="auth-email-input">Email Address</label>
            <div className="login-field-icon-wrapper">
              <Mail size={16} className="login-field-icon" />
              <input 
                type="email" 
                id="auth-email-input" 
                className="form-input login-field-with-icon" 
                placeholder="name@example.com" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                required
              />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: '1.25rem' }}>
            <label className="form-label" htmlFor="auth-password-input">Password</label>
            <div className="login-field-icon-wrapper" style={{ position: 'relative' }}>
              <Lock size={16} className="login-field-icon" />
              <input 
                type={showPassword ? 'text' : 'password'} 
                id="auth-password-input" 
                className="form-input login-field-with-icon" 
                placeholder="••••••••" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                required
                minLength={6}
                style={{ paddingRight: '2.5rem' }}
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                style={{
                  position: 'absolute',
                  right: '0.75rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted, #94a3b8)',
                  cursor: 'pointer',
                  padding: '0.25rem',
                  display: 'flex',
                  alignItems: 'center'
                }}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button 
            type="submit" 
            className="btn btn-primary" 
            style={{ width: '100%', justifyContent: 'center' }}
            disabled={loading}
          >
            {isSignUp ? <UserPlus size={18} /> : <LogIn size={18} />}
            <span>{loading ? 'Please wait...' : (isSignUp ? 'Create Account' : 'Sign In')}</span>
          </button>

          <button
            type="button"
            className="login-back-btn"
            style={{ alignSelf: 'center', marginTop: '0.25rem' }}
            onClick={() => {
              setIsSignUp(!isSignUp);
              setError('');
            }}
          >
            {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
          </button>
        </form>

        {/* Divider */}
        <div className="login-divider">
          <hr className="login-divider-line" />
          <span className="login-divider-text">OR CONTINUE WITH</span>
          <hr className="login-divider-line" />
        </div>

        <div className="login-buttons">
          {/* Official Google OAuth Sign-In */}
          <div className="google-auth-wrapper" style={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={handleGoogleError}
              theme="filled_blue"
              shape="pill"
              text={isSignUp ? 'signup_with' : 'signin_with'}
              width="300"
            />
          </div>

          {/* Developer Bypass & Simulation Toggle */}
          {!showDevForm && !showSimulatedGoogle ? (
            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="login-back-btn"
                onClick={() => setShowSimulatedGoogle(true)}
              >
                <span>Offline Google Test</span>
              </button>
              <span style={{ color: 'var(--text-muted, #94a3b8)' }}>•</span>
              <button
                type="button"
                className="login-back-btn"
                onClick={() => setShowDevForm(true)}
              >
                <ShieldCheck size={14} />
                <span>Developer Bypass</span>
              </button>
            </div>
          ) : showSimulatedGoogle ? (
            <div className="login-google-expanded">
              <span className="form-label">Simulated Google Account Email</span>
              <div className="login-google-input-row">
                <input 
                  type="email" 
                  className="form-input" 
                  value={googleEmail}
                  onChange={(e) => setGoogleEmail(e.target.value)}
                  placeholder="friend@gmail.com"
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
                onClick={() => setShowSimulatedGoogle(false)}
                className="login-back-btn"
              >
                <ArrowLeft size={14} />
                <span>Back</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleDeveloperLogin} className="dev-login-form login-dev-form">
              <div className="form-group">
                <label className="form-label" htmlFor="dev-name-input">Developer Name</label>
                <div className="login-field-icon-wrapper">
                  <User size={16} className="login-field-icon" />
                  <input 
                    type="text" 
                    id="dev-name-input" 
                    className="form-input login-field-with-icon" 
                    placeholder="Enter name" 
                    value={devName}
                    onChange={(e) => setDevName(e.target.value)}
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label className="form-label" htmlFor="dev-email-input">Developer Email</label>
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
                style={{ width: '100%', justifyContent: 'center' }}
                disabled={loading}
              >
                <ShieldCheck size={18} />
                <span>Developer Login</span>
              </button>

              <button 
                type="button"
                onClick={() => setShowDevForm(false)}
                className="login-back-btn"
                style={{ alignSelf: 'center', marginTop: '0.5rem' }}
              >
                <ArrowLeft size={14} />
                <span>Back</span>
              </button>
            </form>
          )}
        </div>

        <p className="login-footnote">
          By logging in, your data will be securely isolated in your local SQLite database folder.
        </p>
      </div>
    </div>
  );
}
export default Login;
