import { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { MentalStateProvider } from './context/MentalStateContext';
import { CompanionProvider } from './context/CompanionContext';

function NotFoundRedirect() {
  const { user } = useAuth();
  return <Navigate to={user ? "/dashboard" : "/"} replace />;
}
import { AuthGuard, OnboardingGuard } from './components/AuthGuard';
import { AppLayout } from './components/AppLayout';
import { AppSessionTelemetry } from './components/AppSessionTelemetry';
import { PageLoader } from './components/PageLoader';

// Lazy-loaded Pages for bundle optimization
const Landing = lazy(() => import('./pages/Landing'));
const Login = lazy(() => import('./pages/Login'));
const Onboarding = lazy(() => import('./pages/Onboarding'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Goals = lazy(() => import('./pages/Goals'));
const Journal = lazy(() => import('./pages/Journal'));
const Tools = lazy(() => import('./pages/Tools'));
const Pomodoro = lazy(() => import('./pages/Pomodoro'));
const Meditation = lazy(() => import('./pages/Meditation'));
const Breathing = lazy(() => import('./pages/Breathing'));
const Soundscapes = lazy(() => import('./pages/Soundscapes'));
const Insights = lazy(() => import('./pages/Insights'));
const Assessment = lazy(() => import('./pages/Assessment'));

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
                <Suspense fallback={<PageLoader />}>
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
                    <Route path="*" element={<NotFoundRedirect />} />
                  </Routes>
                </Suspense>
              </HashRouter>
            </CompanionProvider>
          </MentalStateProvider>
        </AuthProvider>
      </ThemeProvider>
    </GoogleOAuthProvider>
  );
}
export default App;
