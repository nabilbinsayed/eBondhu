import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { Calendar, Download, Plus, Trash2, HelpCircle } from 'lucide-react';
import { trackEvent } from '../services/telemetry';
import { usePostCoreAction } from '../hooks/usePostCoreAction';
import { ProfilingPrompt } from '../components/ProfilingPrompt';
import { EmaPrompt } from '../components/EmaPrompt';

export function Journal() {
  const { token } = useAuth();
  const [entries, setEntries] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [content, setContent] = useState('');
  const [mood, setMood] = useState('Neutral');
  const [saveStatus, setSaveStatus] = useState('All changes saved');
  const [showPrompt, setShowPrompt] = useState(false);
  const [activePrompt, setActivePrompt] = useState('');
  const debounceRef = useRef(null);
  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);
  const post = usePostCoreAction();

  const prompts = [
    "What made you smile today, even if it was something small?",
    "Describe one challenge you faced today and how you handled it.",
    "List three things that are currently bringing peace to your life.",
    "If you could write a letter of encouragement to your future self, what would it say?",
    "How have you taken care of your body or mind today?",
    "Write about a person you are grateful to have in your life and why."
  ];

  const moodsList = [
    { label: 'Happy' },
    { label: 'Neutral' },
    { label: 'Calm' },
    { label: 'Stressed' },
    { label: 'Sad' },
    { label: 'Tired' }
  ];

  // Defined after fetchJournals/setters below, so wrapped in useCallback for
  // stable identity in the mount-effect dependency array.
  const handleSelectEntry = useCallback((entry) => {
    setSelectedId(entry.id);
    setContent(entry.content);
    setMood(entry.mood);
    setSaveStatus('All changes saved');
  }, []);

  const handleNewEntry = useCallback(() => {
    setSelectedId('new-' + Date.now());
    setContent('');
    setMood('Neutral');
    setSaveStatus('Draft started');
  }, []);

  const fetchJournals = useCallback(async (selectLatest = true) => {
    if (!token) return;
    try {
      const data = await api.get('/api/journals');
      const safeData = Array.isArray(data) ? data : [];
      setEntries(safeData);

      if (selectLatest && safeData.length > 0) {
        handleSelectEntry(safeData[0]);
      } else if (safeData.length === 0) {
        handleNewEntry();
      }
    } catch (err) {
      console.error('Failed to load journal entries:', err);
      setEntries([]);
    }
  }, [token, handleSelectEntry, handleNewEntry]);

  // Load journals
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchJournals();
  }, [fetchJournals]);

  // Trigger Crisis Warning if specific distress keywords are written
  const checkDistressKeywords = (text) => {
    const distressPhrases = [
      'suicide', 'kill myself', 'want to die', 'end my life', 'better off dead',
      'আত্মহত্যা', 'মরতে চাই', 'জীবন শেষ'
    ];
    const lowerText = text.toLowerCase();
    const hasDistress = distressPhrases.some(phrase => lowerText.includes(phrase));
    if (hasDistress) {
      window.dispatchEvent(new CustomEvent('ebondhu-trigger-crisis', { detail: { source: 'journal' } }));
      api.post('/api/crisis', { source: 'journal', context: text.slice(0, 200) }).catch(err => {
            console.error('Failed to log crisis:', err);
        });
    }
  };

  // Auto-save logic (debounced)
  const handleContentChange = (e) => {
    const text = e.target.value;
    setContent(text);
    setSaveStatus('Typing...');
    checkDistressKeywords(text);

    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(() => {
      saveEntry(selectedId, text, mood);
    }, 1500); // Wait 1.5 seconds after user stops typing
  };

  const handleMoodChange = (e) => {
    const nextMood = e.target.value;
    setMood(nextMood);
    saveEntry(selectedId, content, nextMood);
  };

  // Save journal API call
  const saveEntry = async (id, currentContent, currentMood) => {
    if (!token) return;
    setSaveStatus('Saving changes...');

    // Determine clean date key
    let dateStr = new Date().toISOString();
    const matched = entries.find(e => e.id === id);
    if (matched) {
      dateStr = matched.date;
    }

    try {
      const dbId = id.startsWith('new-') ? id : id;
      const result = await api.post('/api/journals', {
        id: dbId,
        date: dateStr,
        content: currentContent,
        mood: currentMood
      });

      const isNew = id.startsWith('new-');
      trackEvent(isNew ? 'journal_create' : 'journal_update', {
        id: dbId,
        mood: currentMood,
        chars: (currentContent || '').length
      });

      if (isNew) {
        post.onActionComplete('journal_create');
      }

      setSaveStatus('All changes saved to DB');
      // If we created a new entry, we need to refresh list and map id
      if (id.startsWith('new-')) {
        const savedJournal = result.journal || result;
        setSelectedId(savedJournal.id);
        fetchJournals(false);
      } else {
        // Just update local list item state
        setEntries(prev => prev.map(e => e.id === id ? { ...e, content: currentContent, mood: currentMood } : e));
      }
    } catch {
      setSaveStatus('Error connecting to server');
    }
  };

  // Delete Journal Entry
  const handleDeleteEntry = async (id) => {
    if (!window.confirm("Are you sure you want to delete this journal entry permanently?")) return;

    try {
      await api.del(`/api/journals/${id}`);
      fetchJournals(true);
    } catch (err) {
      console.error('Failed to delete entry:', err);
    }
  };

  // Download Markdown Exporter (.md)
  const handleExportMarkdown = () => {
    const matched = entries.find(e => e.id === selectedId);
    const dateFormatted = matched 
      ? new Date(matched.date).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
      : new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    const markdownText = `# eBondhu Daily Journal Entry

**Date**: ${dateFormatted}
**Logged Mood**: ${mood}

---

${content || '_This entry is blank._'}

---
*Created using eBondhu — Your wellbeing companion.*
`;

    const blob = new Blob([markdownText], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `ebondhu_journal_${selectedId}.md`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePickPrompt = () => {
    const randomPrompt = prompts[Math.floor(Math.random() * prompts.length)];
    setActivePrompt(randomPrompt);
    setShowPrompt(true);
  };

  return (
    <div className="fade-in-up page-shell">
      {/* Title Header */}
      <div className="page-header-row">
        <div className="page-header-block">
          <h1 className="page-title">Reflective Journal</h1>
          <p className="page-subtitle">
            Express your mind freely. Your thoughts are kept secure in our local database.
          </p>
        </div>
        
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button className="btn btn-secondary btn-sm" onClick={handlePickPrompt}>
            <HelpCircle size={16} />
            <span>Need Prompt?</span>
          </button>
          <button className="btn btn-primary btn-sm" onClick={handleNewEntry}>
            <Plus size={16} />
            <span>New Entry</span>
          </button>
        </div>
      </div>

      {/* Prompts Overlay banner */}
      {showPrompt && (
        <div className="glass-card" style={{ padding: '1rem 1.5rem', background: 'linear-gradient(135deg, rgba(13, 148, 136, 0.05) 0%, rgba(255, 255, 255, 0.05) 100%)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderLeft: '4px solid var(--primary-400)' }}>
          <div style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--text-primary)' }}>
            <strong>Prompt</strong>: {activePrompt}
          </div>
          <button 
            onClick={() => setShowPrompt(false)} 
            style={{ fontSize: '0.8rem', color: 'var(--text-muted)', cursor: 'pointer', fontWeight: 'bold' }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Grid */}
      <div className="journal-editor-grid">
        
        {/* LEFT COLUMN: Editor */}
        <div className="glass-card" style={{ padding: '2rem' }}>
          {/* Save Status & Controls */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid var(--glass-border)', paddingBottom: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <select 
                className="form-input" 
                value={mood} 
                onChange={handleMoodChange}
                style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem', cursor: 'pointer' }}
              >
                {moodsList.map(m => (
                  <option key={m.label} value={m.label}>{m.label}</option>
                ))}
              </select>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{saveStatus}</span>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button 
                className="btn btn-secondary" 
                style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
                onClick={handleExportMarkdown}
                title="Download as Markdown file"
              >
                <Download size={14} />
                <span>Download .md</span>
              </button>
              
              {!selectedId?.startsWith('new-') && (
                <button 
                  type="button"
                  className="btn btn-secondary btn-icon" 
                  style={{ color: 'var(--danger)' }}
                  onClick={() => handleDeleteEntry(selectedId)}
                  aria-label="Delete journal entry"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>

          {/* Text Editor Area */}
          <textarea
            className="journal-textarea"
            placeholder="Start typing your heart out... autosaves as you write."
            value={content}
            onChange={handleContentChange}
          />
        </div>

        {/* RIGHT COLUMN: History Calendar Browser */}
        <div className="glass-card" style={{ padding: '1.5rem', alignSelf: 'flex-start' }}>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <Calendar size={18} style={{ color: 'var(--primary-400)' }} />
            <span>Past Journal Entries</span>
          </h3>

          <div className="journal-sidebar-list">
            {entries.length > 0 ? (
              entries.map((entry) => {
                const dateObj = new Date(entry.date);
                const day = dateObj.getDate();
                const monthYear = dateObj.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
                const weekday = dateObj.toLocaleDateString('en-US', { weekday: 'short' });

                return (
                  <button 
                    key={entry.id}
                    type="button"
                    className={`journal-list-item ${selectedId === entry.id ? 'active' : ''}`}
                    onClick={() => handleSelectEntry(entry)}
                    aria-current={selectedId === entry.id ? 'true' : undefined}
                    style={{ width: '100%', textStyle: 'inherit', textAlign: 'left', background: 'none', border: 'none' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--primary-400)' }}>{day}</span>
                        <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}>
                          <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>{weekday}</span>
                          <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{monthYear}</span>
                        </div>
                      </div>
                      <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{entry.mood}</span>
                    </div>
                    
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.5rem', whiteSpace: 'nowrap', overflow: 'hidden', textBounding: 'ellipsis', textOverflow: 'ellipsis' }}>
                      {entry.content ? entry.content.substring(0, 40) + '...' : 'Empty entry...'}
                    </p>
                  </button>
                );
              })
            ) : (
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center', paddingBlock: '1rem' }}>
                No entries logged yet. Write your first thought!
              </p>
            )}
          </div>
        </div>

      </div>

      <ProfilingPrompt
        question={post.profileQuestion}
        meta={post.profileMeta}
        onSubmit={post.submitProfileAnswer}
        onClose={post.closeProfile}
      />
      <EmaPrompt
        prompt={post.emaPrompt && post.emaPrompt.prompt}
        triggerEventType={post.emaPrompt && post.emaPrompt.triggerEventType}
        onSubmit={post.submitEma}
        onClose={post.closeEma}
      />
    </div>
  );
}
export default Journal;
