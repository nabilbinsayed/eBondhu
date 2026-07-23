import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { Heart, Calendar, BookHeart, CheckCircle2 } from 'lucide-react';
import { trackEvent } from '../services/telemetry';

export function Gratitude() {
  const { token } = useAuth();
  const [entries, setEntries] = useState([]);
  const [item1, setItem1] = useState('');
  const [item2, setItem2] = useState('');
  const [item3, setItem3] = useState('');
  const [loading, setLoading] = useState(true);
  const [saveMessage, setSaveMessage] = useState('');

  const todayDateStr = new Date().toDateString();

  const fetchGratitudes = useCallback(async () => {
    if (!token) return;
    try {
      const data = await api.get('/api/gratitude');
      const safeData = Array.isArray(data) ? data : [];
      setEntries(safeData);

      const todayEntry = safeData.find(e => new Date(e.date).toDateString() === todayDateStr);
      if (todayEntry) {
        setItem1(todayEntry.item1);
        setItem2(todayEntry.item2);
        setItem3(todayEntry.item3);
      }
    } catch {
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [token, todayDateStr]);

  // Load gratitude entries
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchGratitudes();
  }, [fetchGratitudes]);

  // Handle saving gratitude
  const handleSaveGratitude = async (e) => {
    e.preventDefault();
    if (!item1.trim()) return;

    setSaveMessage('Saving your thoughts...');

    const todayEntry = entries.find(e => new Date(e.date).toDateString() === todayDateStr);
    const id = todayEntry ? todayEntry.id : 'grat-' + Date.now();
    const dateStr = todayEntry ? todayEntry.date : new Date().toISOString();

    try {
      await api.post('/api/gratitude', {
        id,
        date: dateStr,
        item1: item1.trim(),
        item2: item2.trim(),
        item3: item3.trim()
      });

      trackEvent(todayEntry ? 'gratitude_update' : 'gratitude_create', {
        items: [item1.trim(), item2.trim(), item3.trim()].filter(Boolean).length
      });

      setSaveMessage('Saved! Keep focusing on the positives.');
      fetchGratitudes();
      setTimeout(() => setSaveMessage(''), 4000);
    } catch {
      setSaveMessage('Error connecting to server.');
    }
  };

  return (
    <div className="fade-in-up page-shell">
      {/* Header */}
      <div className="page-header-block">
        <h1 className="page-title">Gratitude Board</h1>
        <p className="page-subtitle">
          Nurture a positive mindset by listing three things you are thankful for today.
        </p>
      </div>

      <div className="page-split-grid-reverse">
        
        {/* LEFT COLUMN: Input Card */}
        <div className="gratitude-columns">
          <h2 className="gratitude-section-title">Today's Gratitude</h2>
          
          <div className="glass-card gratitude-form-card">
            <div className="gratitude-form-icon-wrapper">
              <div className="feature-icon-wrapper" style={{ backgroundColor: 'var(--accent-400)', color: 'white', margin: 0 }}>
                <Heart size={24} style={{ fill: 'white' }} />
              </div>
            </div>
            
            <h3 className="gratitude-form-title">
              Three things I am grateful for:
            </h3>
            <p className="gratitude-form-date">
              Date: {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            </p>

            <form onSubmit={handleSaveGratitude} className="gratitude-form-inner">
              <div className="form-group">
                <label className="form-label">1. First Thing</label>
                <input 
                  type="text" 
                  className="form-input"
                  placeholder="e.g. A warm cup of tea this morning" 
                  value={item1}
                  onChange={(e) => setItem1(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">2. Second Thing</label>
                <input 
                  type="text" 
                  className="form-input"
                  placeholder="e.g. Friendly conversation with a classmate" 
                  value={item2}
                  onChange={(e) => setItem2(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">3. Third Thing</label>
                <input 
                  type="text" 
                  className="form-input"
                  placeholder="e.g. Completed my web assignment early" 
                  value={item3}
                  onChange={(e) => setItem3(e.target.value)}
                />
              </div>

              {saveMessage && (
                <div className="gratitude-save-message">
                  {saveMessage}
                </div>
              )}

              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                <CheckCircle2 size={18} />
                <span>Save Gratitude</span>
              </button>
            </form>
          </div>
        </div>

        {/* RIGHT COLUMN: History Wall */}
        <div className="gratitude-columns">
          <h2 className="gratitude-section-title">Your Gratitude Wall</h2>

          {loading ? (
            <div className="text-center" style={{ padding: '3rem' }}>
              <div className="loading-spinner" style={{ marginInline: 'auto' }}></div>
            </div>
          ) : entries.length > 0 ? (
            <div className="gratitude-wall-grid">
              {entries.map((entry) => {
                const dateObj = new Date(entry.date);
                const formattedDate = dateObj.toLocaleDateString('en-US', {
                  month: 'short', day: 'numeric', year: 'numeric'
                });

                return (
                  <div key={entry.id} className="glass-card gratitude-wall-card">
                    <div className="gratitude-wall-card-date">
                      <Calendar size={14} />
                      <span>{formattedDate}</span>
                    </div>

                    <ul className="gratitude-wall-list">
                      <li>{entry.item1}</li>
                      {entry.item2 && <li>{entry.item2}</li>}
                      {entry.item3 && <li>{entry.item3}</li>}
                    </ul>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="glass-card gratitude-empty">
              <BookHeart size={32} />
              <p>Your gratitude wall is empty. Log three positives today to start building your streak!</p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
export default Gratitude;
