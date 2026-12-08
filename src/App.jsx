import { lazy, Suspense, useEffect, useState } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { PrefsProvider } from './lib/prefs.jsx';
import { FocusProvider } from './lib/focus.jsx';
import { ToastProvider } from './components/ui.jsx';
import { Shell } from './components/Shell.jsx';
import { startSync } from './lib/sync.js';
import { autoBackupIfDue } from './lib/backup.js';
import { startCalendars } from './lib/calendar.js';
import { startReminders } from './lib/reminders.js';
import Today from './pages/Today.jsx';
import Welcome from './pages/Welcome.jsx';

const Trackers = lazy(() => import('./pages/Trackers.jsx'));
const Study = lazy(() => import('./pages/Study.jsx'));
const Goals = lazy(() => import('./pages/Goals.jsx'));
const Journal = lazy(() => import('./pages/Journal.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Tools = lazy(() => import('./pages/Tools.jsx'));
const Focus = lazy(() => import('./tools/Focus.jsx'));
const Breathe = lazy(() => import('./tools/Breathe.jsx'));
const Sounds = lazy(() => import('./tools/Sounds.jsx'));
const Meditate = lazy(() => import('./tools/Meditate.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const Mini = lazy(() => import('./pages/Mini.jsx'));

const isFirstRun = () => { try { return !localStorage.getItem('eb.welcomed'); } catch { return false; } };

export default function App() {
  const [welcomed, setWelcomed] = useState(() => !isFirstRun());
  useEffect(() => {
    startSync();
    startCalendars();
    startReminders();
    autoBackupIfDue().catch(() => {});
  }, []);

  return (
    <PrefsProvider>
      <ToastProvider>
        <FocusProvider>
          {!welcomed ? (
            <Welcome onDone={() => setWelcomed(true)} />
          ) : (
            <HashRouter>
              <Suspense fallback={null}>
                <Routes>
                  <Route path="/mini" element={<Mini />} />
                  <Route element={<Shell />}>
                    <Route path="/" element={<Today />} />
                    <Route path="/track" element={<Trackers />} />
                    <Route path="/track/:id" element={<Trackers />} />
                    <Route path="/study" element={<Study />} />
                    <Route path="/goals" element={<Goals />} />
                    <Route path="/journal" element={<Journal />} />
                    <Route path="/journal/:id" element={<Journal />} />
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/progress" element={<Navigate to="/dashboard" replace />} />
                    <Route path="/tools" element={<Tools />} />
                    <Route path="/tools/focus" element={<Focus />} />
                    <Route path="/tools/breathe" element={<Breathe />} />
                    <Route path="/tools/sounds" element={<Sounds />} />
                    <Route path="/tools/meditate" element={<Meditate />} />
                    <Route path="/settings" element={<Settings />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Route>
                </Routes>
              </Suspense>
            </HashRouter>
          )}
        </FocusProvider>
      </ToastProvider>
    </PrefsProvider>
  );
}
