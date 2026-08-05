import { useContext, useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ThemeContext } from '../context/ThemeContext';
import { CompanionAvatar } from './CompanionAvatar';
import { CrisisModal } from './CrisisModal';
import { StartupQuote } from './StartupQuote';
import { useCompanion } from '../context/CompanionContext';
import { api } from '../services/api';
import {
  LayoutDashboard,
  CheckSquare,
  BookOpen,
  Wrench,
  LogOut,
  Sun,
  Moon,
  LineChart,
  ClipboardList,
  X
} from 'lucide-react';

export function AppLayout() {
  const { user, token, logout } = useAuth();
  const { theme, toggleTheme } = useContext(ThemeContext);
  const navigate = useNavigate();
  const companion = useCompanion();

  const [hasJournalToday, setHasJournalToday] = useState(true);
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function checkTodayJournal() {
      try {
        const res = await api.get('/api/journal-entries');
        if (!isMounted) return;
        const todayStr = new Date().toDateString();
        const found = res.some(e => {
          try {
            return new Date(e.date).toDateString() === todayStr;
          } catch {
            return false;
          }
        });
        setHasJournalToday(found);
        if (!found && !sessionStorage.getItem('journalBannerDismissed')) {
          setShowBanner(true);
        }
      } catch (err) {
        console.warn('Could not check today journal:', err);
      }
    }
    if (user) {
      checkTodayJournal();
    }
    return () => { isMounted = false; };
  }, [user]);

  const handleDismissBanner = () => {
    sessionStorage.setItem('journalBannerDismissed', 'true');
    setShowBanner(false);
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const navItems = [
    { path: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} /> },
    { path: '/goals', label: 'Goals & Tasks', icon: <CheckSquare size={20} /> },
    { path: '/journal', label: 'Journal', icon: <BookOpen size={20} />, badge: !hasJournalToday },
    { path: '/tools', label: 'Tools', icon: <Wrench size={20} /> },
    { path: '/assessment', label: 'Assessment', icon: <ClipboardList size={20} /> },
    { path: '/insights', label: 'Insights', icon: <LineChart size={20} /> },
  ];

  const mobileNavItems = [
    { path: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} /> },
    { path: '/goals', label: 'Goals', icon: <CheckSquare size={20} /> },
    { path: '/journal', label: 'Journal', icon: <BookOpen size={20} />, badge: !hasJournalToday },
    { path: '/tools', label: 'Tools', icon: <Wrench size={20} /> },
    { path: '/insights', label: 'Insights', icon: <LineChart size={20} /> },
  ];

  return (
    <div className="app-layout">
      {/* 1. Desktop Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <span className="gradient-text">eBondhu</span>
          <span className="sidebar-logo-sub">wellbeing</span>
        </div>

        <nav className="sidebar-menu">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            >
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                {item.icon}
                {item.badge && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '-3px',
                      right: '-4px',
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      backgroundColor: '#ef4444',
                      boxShadow: '0 0 0 2px var(--bg-surface)'
                    }}
                    title="No journal entry yet today"
                  />
                )}
              </div>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-actions">
          <button
            type="button"
            onClick={() => toggleTheme(token)}
            className="sidebar-link"
            aria-label={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
          >
            {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
            <span>{theme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="sidebar-link sidebar-link-danger"
            aria-label="Log out"
          >
            <LogOut size={20} />
            <span>Logout</span>
          </button>
        </div>

        {/* Companion sidebar presence */}
        {user && (
          <Link
            to="/dashboard"
            className="sidebar-companion"
            aria-label={`Go to dashboard — ${companion?.name ?? 'Bondhu'} is here`}
            title={companion?.name ?? 'Bondhu'}
            style={companion?.accentColor ? { '--companion-accent-color': companion.accentColor } : undefined}
          >
            <CompanionAvatar
              size="sm"
              mood={companion?.mood ?? 'neutral'}
              animation={companion?.idleAnim?.replace('companion-anim-', '') || 'idle'}
              glow={true}
            />
            <span className="sidebar-companion__name">{companion?.name ?? 'Bondhu'}</span>
          </Link>
        )}

        {user && (
          <div className="sidebar-profile">
            <img
              src={user.picture || 'https://api.dicebear.com/7.x/bottts/svg?seed=' + user.name}
              alt={user.name}
              className="profile-pic"
            />
            <div className="profile-info">
              <span className="profile-name">{user.name}</span>
              <span className="profile-email">{user.email}</span>
            </div>
          </div>
        )}
      </aside>

      {/* 2. Mobile Top Header */}
      <header className="mobile-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {/* Companion icon — small, links to dashboard */}
          {user && (
            <button
              type="button"
              className="mobile-companion-btn"
              onClick={() => navigate('/dashboard')}
              aria-label={`${companion?.name ?? 'Bondhu'} — tap to go to dashboard`}
              style={companion?.accentColor ? { '--companion-accent-color': companion.accentColor } : undefined}
            >
              <CompanionAvatar
                size="sm"
                mood={companion?.mood ?? 'neutral'}
                animation="idle"
                glow={true}
              />
            </button>
          )}
          <div className="sidebar-logo">
            <span className="gradient-text">eBondhu</span>
          </div>
        </div>

        <div className="mobile-header-actions">
          <button
            type="button"
            onClick={() => toggleTheme(token)}
            className="mobile-icon-btn"
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="mobile-icon-btn is-danger"
            aria-label="Log out"
          >
            <LogOut size={20} />
          </button>
        </div>
      </header>

      {/* 3. Mobile Bottom Nav (5 primary items max) */}
      <nav className="mobile-nav" aria-label="Primary">
        {mobileNavItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}
          >
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              {item.icon}
              {item.badge && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-2px',
                    right: '-4px',
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    backgroundColor: '#ef4444'
                  }}
                />
              )}
            </div>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      {/* 4. Page Content Outlet */}
      <main className="main-content">
        {showBanner && (
          <div
            style={{
              background: 'linear-gradient(90deg, var(--primary-100), var(--accent-100))',
              border: '1px solid var(--primary-300)',
              borderRadius: 'var(--radius-md)',
              padding: '0.75rem 1rem',
              marginBottom: '1rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              color: 'var(--text-primary)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.9rem' }}>
              <span style={{ fontSize: '1.2rem' }}>✨</span>
              <span>
                You haven't journaled today — take a moment to reflect?{' '}
                <Link to="/journal" style={{ color: 'var(--primary-600)', fontWeight: 700, textDecoration: 'underline' }}>
                  Write entry →
                </Link>
              </span>
            </div>
            <button
              onClick={handleDismissBanner}
              style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex' }}
              title="Dismiss for today"
            >
              <X size={18} />
            </button>
          </div>
        )}
        <Outlet />
      </main>

      {/* 5. Crisis overlay and once-per-day startup quote — MascotWidget removed */}
      <StartupQuote />
      <CrisisModal />
    </div>
  );
}
