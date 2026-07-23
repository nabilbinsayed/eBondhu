import { useContext } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ThemeContext } from '../context/ThemeContext';
import { MascotWidget } from './MascotWidget';
import { CrisisModal } from './CrisisModal';
import { StartupQuote } from './StartupQuote';
import {
  LayoutDashboard,
  CheckSquare,
  BookOpen,
  Heart,
  Timer,
  Wind,
  LogOut,
  Sun,
  Moon,
  LineChart,
  ClipboardList
} from 'lucide-react';

export function AppLayout() {
  const { user, token, logout } = useAuth();
  const { theme, toggleTheme } = useContext(ThemeContext);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const navItems = [
    { path: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} /> },
    { path: '/assessment', label: 'Clinical Assessment', icon: <ClipboardList size={20} /> },
    { path: '/goals', label: 'Goals & Tasks', icon: <CheckSquare size={20} /> },
    { path: '/journal', label: 'Journal', icon: <BookOpen size={20} /> },
    { path: '/gratitude', label: 'Gratitude Board', icon: <Heart size={20} /> },
    { path: '/pomodoro', label: 'Pomodoro', icon: <Timer size={20} /> },
    { path: '/meditation', label: 'Meditation', icon: <Wind size={20} /> },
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
              {item.icon}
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
        <div className="sidebar-logo">
          <span className="gradient-text">eBondhu</span>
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
        {navItems.slice(0, 5).map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}
          >
            {item.icon}
            <span>{item.label.split(' ')[0]}</span>
          </NavLink>
        ))}
      </nav>

      {/* 4. Page Content Outlet */}
      <main className="main-content">
        <Outlet />
      </main>

      {/* 5. Mascot, Crisis overlay, and once-per-day startup quote */}
      <StartupQuote />
      <MascotWidget />
      <CrisisModal />
    </div>
  );
}
