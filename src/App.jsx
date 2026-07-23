import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { MentalStateProvider } from './context/MentalStateContext';
import { AuthGuard, OnboardingGuard } from './components/AuthGuard';
import { AppLayout } from './components/AppLayout';
import { AppSessionTelemetry } from './components/AppSessionTelemetry';

// Pages
import Landing from './pages/Landing';
import Login from './pages/Login';
import Onboarding from './pages/Onboarding';
import Dashboard from './pages/Dashboard';
import Goals from './pages/Goals';
import Journal from './pages/Journal';
import Gratitude from './pages/Gratitude';
import Pomodoro from './pages/Pomodoro';
import Meditation from './pages/Meditation';
import Insights from './pages/Insights';
import Assessment from './pages/Assessment';

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <MentalStateProvider>
          <AppSessionTelemetry />
          <HashRouter>
          <Routes>
            {/* Public/Unauthenticated Routes */}
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />

            {/* Onboarding Flow (Needs Auth but incomplete onboarding status) */}
            <Route 
              path="/onboarding" 
              element={
                <OnboardingGuard>
                  <Onboarding />
                </OnboardingGuard>
              } 
            />

            {/* Authenticated Dashboard Shell Layout */}
            <Route 
              element={
                <AuthGuard>
                  <AppLayout />
                </AuthGuard>
              }
            >
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/assessment" element={<Assessment />} />
              <Route path="/goals" element={<Goals />} />
              <Route path="/journal" element={<Journal />} />
              <Route path="/gratitude" element={<Gratitude />} />
              <Route path="/pomodoro" element={<Pomodoro />} />
              <Route path="/meditation" element={<Meditation />} />
              <Route path="/insights" element={<Insights />} />
            </Route>

            {/* Fallback Catch-All */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </HashRouter>
        </MentalStateProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
export default App;
