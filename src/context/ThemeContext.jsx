import { createContext, useState, useEffect } from 'react';

// eslint-disable-next-line react-refresh/only-export-components
export const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    // Prefer saved preference; default dark until light tokens (Phase B) ship.
    const savedTheme = localStorage.getItem('ebondhu_theme');
    return savedTheme || 'dark';
  });

  useEffect(() => {
    // Update theme attribute on root element
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('ebondhu_theme', theme);
  }, [theme]);

  const toggleTheme = async (token) => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);

    // If authenticated, sync with server database
    if (token) {
      try {
        await fetch('/api/user/profile', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ theme: nextTheme })
        });
      } catch (err) {
        console.error('Failed to sync theme preference with backend:', err);
      }
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
