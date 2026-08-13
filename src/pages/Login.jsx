import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { GoogleLogin } from '@react-oauth/google';
import { User, Mail, Lock, LogIn, UserPlus, Eye, EyeOff } from 'lucide-react';
import mascotImg from '../assets/bondhu_mascot.png';

export function Login() {
  const { login, register, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Mode: login or signup
  const [isSignUp, setIsSignUp] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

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
    if (isSignUp && password !== confirmPassword) {
      setError('Passwords do not match. Please verify your password.');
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
      setError('Failed to receive Google authentication credential.');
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

          <div className="form-group">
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

          {isSignUp && (
            <div className="form-group">
              <label className="form-label" htmlFor="auth-confirm-password-input">Confirm Password</label>
              <div className="login-field-icon-wrapper" style={{ position: 'relative' }}>
                <Lock size={16} className="login-field-icon" />
                <input 
                  type={showConfirmPassword ? 'text' : 'password'} 
                  id="auth-confirm-password-input" 
                  className="form-input login-field-with-icon" 
                  placeholder="••••••••" 
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={loading}
                  required
                  minLength={6}
                  style={{ paddingRight: '2.5rem' }}
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  tabIndex={-1}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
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
                  {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          )}

          <button 
            type="submit" 
            className="btn btn-primary" 
            style={{ width: '100%', justifyContent: 'center', marginTop: '0.5rem' }}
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
              setPassword('');
              setConfirmPassword('');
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

        {/* Official Google OAuth Sign-In */}
        <div className="login-buttons">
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
        </div>

        <p className="login-footnote">
          Your personal mental health and wellbeing data is end-to-end protected and private.
        </p>
      </div>
    </div>
  );
}
export default Login;
