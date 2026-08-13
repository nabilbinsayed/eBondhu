import { createContext, useState, useEffect, useContext } from 'react';
import { ThemeContext } from './ThemeContext';
import { api, getToken, clearToken } from '../services/api';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getToken());
  const [loading, setLoading] = useState(true);
  const { setTheme } = useContext(ThemeContext);

  // Fetch profile on token load
  useEffect(() => {
    async function loadProfile() {
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }

      try {
        const userData = await api.get('/api/auth/me');
        setUser(userData);
        if (userData.theme) {
          setTheme(userData.theme);
        }
      } catch (err) {
        // 401/403 already cleared the token and redirected.
        if (err.status !== 401 && err.status !== 403) {
          console.error('Failed to load user profile:', err);
        }
        setUser(null);
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, [token, setTheme]);

  // Listen for unauthorized 401/403 events from api.js to sync state
  useEffect(() => {
    const handleUnauthorized = () => {
      setToken(null);
      setUser(null);
    };
    window.addEventListener('ebondhu-auth-unauthorized', handleUnauthorized);
    return () => window.removeEventListener('ebondhu-auth-unauthorized', handleUnauthorized);
  }, []);

  // Standard Email/Password Login
  const login = async (email, password) => {
    setLoading(true);
    try {
      const data = await api.post('/api/auth/login', { email, password });
      localStorage.setItem('ebondhu_token', data.token);
      setToken(data.token);
      setUser(data.user);
      if (data.user.theme) {
        setTheme(data.user.theme);
      }
      return data.user;
    } catch (err) {
      setLoading(false);
      throw err;
    }
  };

  // Standard Email/Password Registration
  const register = async (name, email, password) => {
    setLoading(true);
    try {
      const data = await api.post('/api/auth/register', { name, email, password });
      localStorage.setItem('ebondhu_token', data.token);
      setToken(data.token);
      setUser(data.user);
      if (data.user.theme) {
        setTheme(data.user.theme);
      }
      return data.user;
    } catch (err) {
      setLoading(false);
      throw err;
    }
  };

  // Login via Google OAuth Token
  const loginWithGoogle = async (googleToken) => {
    setLoading(true);
    try {
      const data = await api.post('/api/auth/google', { token: googleToken });
      localStorage.setItem('ebondhu_token', data.token);
      setToken(data.token);
      setUser(data.user);
      if (data.user.theme) {
        setTheme(data.user.theme);
      }
      return data.user;
    } catch (err) {
      setLoading(false);
      throw err;
    }
  };

  // Login via Developer/Guest credentials
  const loginAsDeveloper = async (name, email) => {
    setLoading(true);
    try {
      const data = await api.post('/api/auth/developer', { name, email });
      localStorage.setItem('ebondhu_token', data.token);
      setToken(data.token);
      setUser(data.user);
      if (data.user.theme) {
        setTheme(data.user.theme);
      }
      return data.user;
    } catch (err) {
      setLoading(false);
      throw err;
    }
  };

  // Logout
  const logout = () => {
    clearToken();
    setToken(null);
    setUser(null);
  };

  // Update profile settings
  const updateProfile = async (updates) => {
    if (!token) return;
    try {
      const data = await api.put('/api/user/profile', updates);
      setUser(data.user);
      return data.user;
    } catch (err) {
      console.error('Profile update error:', err);
      throw err;
    }
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, loginWithGoogle, loginAsDeveloper, logout, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
