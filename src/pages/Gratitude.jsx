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
      setEntries(data);

      const todayEntry = data.find(e => new Date(e.date).toDateString() === todayDateStr);
      if (todayEntry) {
        setItem1(todayEntry.item1);
        setItem2(todayEntry.item2);
        setItem3(todayEntry.item3);
      }
    } catch {
      // Silently fail loading history; the empty state is still usable.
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

      setSaveMessage('Saved successfully! Keep focusing on the positives. 💚');
      fetchGratitudes();
      setTimeout(() => setSaveMessage(''), 4000);
    } catch {
      setSaveMessage('Error connecting to server.');
    }
  };

  return (
    <div className="fade-in-up" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {/* Header */}
      <div>
        <h1 style={{ fontSize: 'var(--fs-h1)' }}>Gratitude Board</h1>
        <p style={{ color: 'var(--text-secondary)' }}>
          Nurture a positive mindset by listing three things you are thankful for today.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 2fr', gap: '1.5rem' }}>
        
        {/* LEFT COLUMN: Input Card */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Today's Gratitude</h2>
          
          <div className="glass-card" style={{ padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.25rem' }}>
              <div className="feature-icon-wrapper" style={{ backgroundColor: 'var(--accent-400)', color: 'white', margin: 0 }}>
                <Heart size={24} style={{ fill: 'white' }} />
              </div>
            </div>
            
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, textAlign: 'center', marginBottom: '0.25rem' }}>
              Three things I am grateful for:
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textAlign: 'center', marginBottom: '1.5rem' }}>
              Date: {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            </p>

            <form onSubmit={handleSaveGratitude} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="form-group">
                <label className="form-label" style={{ fontSize: '0.75rem' }}>1. First Thing</label>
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
                <label className="form-label" style={{ fontSize: '0.75rem' }}>2. Second Thing</label>
                <input 
                  type="text" 
                  className="form-input"
                  placeholder="e.g. Friendly conversation with a classmate" 
                  value={item2}
                  onChange={(e) => setItem2(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" style={{ fontSize: '0.75rem' }}>3. Third Thing</label>
                <input 
                  type="text" 
                  className="form-input"
                  placeholder="e.g. Completed my web assignment early" 
                  value={item3}
                  onChange={(e) => setItem3(e.target.value)}
                />
              </div>

              {saveMessage && (
                <div style={{ padding: '0.6rem', backgroundColor: 'var(--glass-heavy)', border: '1px solid var(--glass-border)', borderRadius: 'var(--radius-md)', fontSize: '0.8rem', color: 'var(--primary-500)', fontWeight: 600, textAlign: 'center' }}>
                  {saveMessage}
                </div>
              )}

              <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '0.5rem', gap: '0.5rem' }}>
                <CheckCircle2 size={18} />
                <span>Save Gratitude</span>
              </button>
            </form>
          </div>
        </div>

        {/* RIGHT COLUMN: History Wall */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Your Gratitude Wall</h2>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '3rem' }}>
              <div className="loading-spinner" style={{ marginInline: 'auto' }}></div>
            </div>
          ) : entries.length > 0 ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '1rem', maxHeight: '580px', overflowY: 'auto', paddingRight: '0.25rem' }}>
              {entries.map((entry) => {
                const dateObj = new Date(entry.date);
                const formattedDate = dateObj.toLocaleDateString('en-US', {
                  month: 'short', day: 'numeric', year: 'numeric'
                });

                return (
                  <div key={entry.id} className="glass-card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.5rem', color: 'var(--text-muted)' }}>
                      <Calendar size={14} />
                      <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>{formattedDate}</span>
                    </div>

                    <ul style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', paddingLeft: '0.5rem' }}>
                      <li style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', listStyleType: 'disc', listStylePosition: 'outside', marginLeft: '1rem' }}>
                        {entry.item1}
                      </li>
                      {entry.item2 && (
                        <li style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', listStyleType: 'disc', listStylePosition: 'outside', marginLeft: '1rem' }}>
                          {entry.item2}
                        </li>
                      )}
                      {entry.item3 && (
                        <li style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', listStyleType: 'disc', listStylePosition: 'outside', marginLeft: '1rem' }}>
                          {entry.item3}
                        </li>
                      )}
                    </ul>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="glass-card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              <BookHeart size={32} style={{ marginInline: 'auto', marginBottom: '1rem', color: 'var(--text-muted)' }} />
              <p style={{ fontSize: '0.85rem' }}>Your gratitude wall is empty. Log three positives today to start building your streak!</p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
export default Gratitude;
