import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function AuthGuard({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p className="loading-text">Connecting to eBondhu...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

export function OnboardingGuard({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p className="loading-text">Connecting to eBondhu...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // If user completed onboarding, direct them back to dashboard
  if (user.onboarding_complete === 1) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

export function TourGuard({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p className="loading-text">Connecting to eBondhu...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Allow if just finished onboarding or explicitly viewing tour
  const isFresh = sessionStorage.getItem('justFinishedOnboarding') === 'true';
  if (!isFresh && user.onboarding_complete !== 1) {
    return <Navigate to="/onboarding" replace />;
  }

  return children;
}
