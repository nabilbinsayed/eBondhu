import { lazy, Suspense, useEffect, useState } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { PrefsProvider } from './lib/prefs.jsx';
import { FocusProvider } from './lib/focus.jsx';
import { ToastProvider, useToast } from './components/ui.jsx';
import { Shell } from './components/Shell.jsx';
import { startSync } from './lib/sync.js';
import { autoBackupIfDue } from './lib/backup.js';
import { startCalendars } from './lib/calendar.js';
import { startReminders } from './lib/reminders.js';
import { installAndroidBackHandler } from './lib/back.js';
import { usePrefs } from './lib/prefs.jsx';
import { MODULES, useEnabledModules } from './modules/registry.jsx';
import Today from './pages/Today.jsx';
import Welcome from './pages/Welcome.jsx';

const Trackers = lazy(() => import('./pages/Trackers.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Tools = lazy(() => import('./pages/Tools.jsx'));
const Focus = lazy(() => import('./tools/Focus.jsx'));
const Breathe = lazy(() => import('./tools/Breathe.jsx'));
const Sounds = lazy(() => import('./tools/Sounds.jsx'));
const Meditate = lazy(() => import('./tools/Meditate.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const Mini = lazy(() => import('./pages/Mini.jsx'));

const isFirstRun = () => { try { return !localStorage.getItem('eb.welcomed'); } catch { return false; } };

function AppRoutes() {
  const { has } = useEnabledModules();
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route path="/mini" element={<Mini />} />
        <Route element={<Shell />}>
          <Route path="/" element={<Today />} />
          <Route path="/track" element={<Trackers />} />
          <Route path="/track/:id" element={<Trackers />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/progress" element={<Navigate to="/dashboard" replace />} />
          <Route path="/tools" element={<Tools />} />
          <Route path="/tools/focus" element={<Focus />} />
          <Route path="/tools/breathe" element={<Breathe />} />
          <Route path="/tools/sounds" element={<Sounds />} />
          <Route path="/tools/meditate" element={<Meditate />} />
          <Route path="/settings" element={<Settings />} />
          {MODULES.map((m) => {
            const Page = m.Page;
            const elem = has(m.id) ? <Page /> : <Navigate to="/" replace />;
            return (
              <Route key={m.id} path={m.to} element={elem} />
            );
          })}
          {has('journal') && (
            <Route path="/journal/:id" element={<MODULE_JOURNAL_PAGE />} />
          )}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

const MODULE_JOURNAL_PAGE = MODULES.find((m) => m.id === 'journal').Page;

function AndroidBackBridge() {
  const toast = useToast();
  const { t } = usePrefs();
  useEffect(() => installAndroidBackHandler({
    onExitHint: () => toast(t('Press back again to exit')),
  }), [toast, t]);
  return null;
}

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
        <AndroidBackBridge />
        <FocusProvider>
          {!welcomed ? (
            <Welcome onDone={() => setWelcomed(true)} />
          ) : (
            <HashRouter>
              <AppRoutes />
            </HashRouter>
          )}
        </FocusProvider>
      </ToastProvider>
    </PrefsProvider>
  );
}
