import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/app.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Dev-only handle for poking at data from the console
if (import.meta.env.DEV) {
  import('./lib/db.js').then((m) => { window.ebDev = m; });
}
