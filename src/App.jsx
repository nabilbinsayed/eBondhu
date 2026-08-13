import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { MentalStateProvider } from './context/MentalStateContext';
import { CompanionProvider } from './context/CompanionContext';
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
import Tools from './pages/Tools';
import Pomodoro from './pages/Pomodoro';
import Meditation from './pages/Meditation';
import Breathing from './pages/Breathing';
import Soundscapes from './pages/Soundscapes';
import Insights from './pages/Insights';
import Assessment from './pages/Assessment';

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '550782817617-ca9crlog9achqbivdcfnjt5gdl7dgh8k.apps.googleusercontent.com';

export function App() {
  return (
    <GoogleOAuthProvider clientId={googleClientId}>
      <ThemeProvider>
        <AuthProvider>
          <MentalStateProvider>
            <CompanionProvider>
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
                    
                    {/* Tools Hub & Sub-Tools */}
                    <Route path="/tools" element={<Tools />} />
                    <Route path="/tools/pomodoro" element={<Pomodoro />} />
                    <Route path="/tools/soundscapes" element={<Soundscapes />} />
                    <Route path="/tools/meditation" element={<Meditation />} />
                    <Route path="/tools/breathing" element={<Breathing />} />

                    {/* Legacy / Direct Route Aliases */}
                    <Route path="/pomodoro" element={<Navigate to="/tools/pomodoro" replace />} />
                    <Route path="/soundscapes" element={<Navigate to="/tools/soundscapes" replace />} />
                    <Route path="/meditation" element={<Navigate to="/tools/meditation" replace />} />
                    <Route path="/breathing" element={<Navigate to="/tools/breathing" replace />} />
                    <Route path="/gratitude" element={<Navigate to="/journal" replace />} />
                    
                    <Route path="/insights" element={<Insights />} />
                  </Route>

                  {/* Fallback Catch-All */}
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </HashRouter>
            </CompanionProvider>
          </MentalStateProvider>
        </AuthProvider>
      </ThemeProvider>
    </GoogleOAuthProvider>
  );
}
export default App;
