import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import {
  getPermission,
  requestPermission as requestReminderPermission,
  rescheduleAll,
  cancelTaskReminder
} from '../utils/reminders';
import {
  Target,
  Plus,
  Trash2,
  ChevronDown,
  ChevronRight,
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  Timer,
  ArrowRight,
  Crosshair,
  CalendarDays,
  ListChecks,
  Sparkles,
  Layers,
  CheckSquare,
  Check
} from 'lucide-react';
import { trackEvent } from '../services/telemetry';
import { usePostCoreAction } from '../hooks/usePostCoreAction';
import { ProfilingPrompt } from '../components/ProfilingPrompt';
import { EmaPrompt } from '../components/EmaPrompt';
import { useCompanion } from '../context/CompanionContext';
import { CompanionMessage } from '../components/CompanionMessage';
import { getPageContext } from '../utils/companionDialogue';

// Sleek Custom Select Component for high-craft dropdown UI
const CustomSelect = ({ value, onChange, options, placeholder }) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  const selectedOption = options.find(o => String(o.value) === String(value));

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="custom-select-container" ref={dropdownRef}>
      <button
        type="button"
        className={`custom-select-trigger ${isOpen ? 'is-open' : ''} ${!selectedOption ? 'is-placeholder' : ''}`}
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
      >
        <span className="custom-select-value">
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown size={15} className={`custom-select-chevron ${isOpen ? 'is-rotated' : ''}`} />
      </button>

      {isOpen && (
        <div className="custom-select-dropdown fade-in-down">
          <div
            className={`custom-select-option ${!value ? 'is-selected' : ''}`}
            onClick={() => {
              onChange('');
              setIsOpen(false);
            }}
          >
            <span className="option-text">{placeholder}</span>
            {!value && <Check size={14} className="option-check" />}
          </div>
          {options.map((opt) => {
            const isSelected = String(opt.value) === String(value);
            return (
              <div
                key={opt.value}
                className={`custom-select-option ${isSelected ? 'is-selected' : ''}`}
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
              >
                <span className="option-text">{opt.label}</span>
                {isSelected && <Check size={14} className="option-check" />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

const Goals = () => {
  const companion = useCompanion();
  const { token } = useAuth();
  const [goals, setGoals] = useState([]);
  const post = usePostCoreAction();
  const [expandedNodes, setExpandedNodes] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [showBuilder, setShowBuilder] = useState(true);

  // Form inputs
  const [newLifeGoal, setNewLifeGoal] = useState('');
  const [newLifeGoalCategory, setNewLifeGoalCategory] = useState('Career & Skills');
  const [newLifeGoalHorizon, setNewLifeGoalHorizon] = useState('1 Year');
  const [newWeeklyGoal, setNewWeeklyGoal] = useState('');
  const [selectedLifeGoalId, setSelectedLifeGoalId] = useState('');
  const [newDailyTask, setNewDailyTask] = useState('');
  const [selectedWeeklyGoalId, setSelectedWeeklyGoalId] = useState('');
  const [newDailyRemindAt, setNewDailyRemindAt] = useState('09:00');
  const [newDailyPomodoroTarget, setNewDailyPomodoroTarget] = useState(50);

  // Inline creation helper state for quick-adding inside a weekly target
  const [inlineTaskInput, setInlineTaskInput] = useState({});

  // Reminders states
  const [hasNotificationPermission, setHasNotificationPermission] = useState('default');

  const fetchGoals = useCallback(async () => {
    if (!token) return;
    try {
      setError(false);
      const data = await api.get('/api/goals');
      setGoals(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load goals:', err);
      setError(true);
      setGoals([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  // Load goals
  useEffect(() => {
    fetchGoals();
    setHasNotificationPermission(getPermission());
  }, [fetchGoals]);

  // Auto expand nodes on initial load if goals exist
  useEffect(() => {
    if (goals.length > 0 && Object.keys(expandedNodes).length === 0) {
      const initialExpanded = {};
      goals.forEach(g => {
        initialExpanded[g.id] = true;
      });
      setExpandedNodes(initialExpanded);
    }
  }, [goals]);

  // Re-arm reminders whenever goals change
  useEffect(() => {
    rescheduleAll(goals);
  }, [goals]);

  // Request notifications permission
  const requestNotificationPermission = async () => {
    const permission = await requestReminderPermission();
    setHasNotificationPermission(permission);
  };

  // Toggle node expansion
  const toggleExpand = (id) => {
    setExpandedNodes(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  // 1. Add Life Goal
  const handleAddLifeGoal = async (e) => {
    e.preventDefault();
    if (!newLifeGoal.trim()) return;

    const id = 'goal-' + Date.now();
    try {
      await api.post('/api/goals', {
        id,
        title: newLifeGoal.trim(),
        type: 'life',
        category: newLifeGoalCategory,
        horizon: newLifeGoalHorizon
      });
      setNewLifeGoal('');
      setSelectedLifeGoalId(id);
      setExpandedNodes(prev => ({ ...prev, [id]: true }));
      fetchGoals();
    } catch (err) {
      console.error('Failed to add life goal:', err);
    }
  };

  // 2. Add Weekly Goal
  const handleAddWeeklyGoal = async (e) => {
    e.preventDefault();
    if (!newWeeklyGoal.trim() || !selectedLifeGoalId) return;

    const id = 'goal-' + Date.now();
    try {
      await api.post('/api/goals', {
        id,
        title: newWeeklyGoal.trim(),
        type: 'weekly',
        parent_id: selectedLifeGoalId
      });
      setNewWeeklyGoal('');
      setSelectedWeeklyGoalId(id);
      setExpandedNodes(prev => ({ ...prev, [selectedLifeGoalId]: true, [id]: true }));
      fetchGoals();
    } catch (err) {
      console.error('Failed to add weekly goal:', err);
    }
  };

  // 3. Add Daily Task
  const handleAddDailyTask = async (e) => {
    e.preventDefault();
    if (!newDailyTask.trim() || !selectedWeeklyGoalId) return;

    const id = 'goal-' + Date.now();
    try {
      await api.post('/api/goals', {
        id,
        title: newDailyTask.trim(),
        type: 'daily',
        parent_id: selectedWeeklyGoalId,
        remind_at: newDailyRemindAt,
        pomodoro_sessions_target: Number(newDailyPomodoroTarget) || 0
      });
      setNewDailyTask('');
      setNewDailyPomodoroTarget(1);
      setExpandedNodes(prev => ({ ...prev, [selectedWeeklyGoalId]: true }));
      fetchGoals();
    } catch (err) {
      console.error('Failed to add daily task:', err);
    }
  };

  // Quick inline add task for a specific weekly target
  const handleInlineAddDailyTask = async (weeklyGoalId) => {
    const title = (inlineTaskInput[weeklyGoalId] || '').trim();
    if (!title) return;

    const id = 'goal-' + Date.now();
    try {
      await api.post('/api/goals', {
        id,
        title,
        type: 'daily',
        parent_id: weeklyGoalId,
        remind_at: '09:00',
        pomodoro_sessions_target: 50
      });
      setInlineTaskInput(prev => ({ ...prev, [weeklyGoalId]: '' }));
      setExpandedNodes(prev => ({ ...prev, [weeklyGoalId]: true }));
      fetchGoals();
    } catch (err) {
      console.error('Failed to add daily task inline:', err);
    }
  };

  // Update a task's reminder time inline
  const handleRemindAtChange = async (taskId, value) => {
    try {
      setGoals(prev => prev.map(g => g.id === taskId ? { ...g, remind_at: value } : g));
      await api.put(`/api/goals/${taskId}`, { remind_at: value });
    } catch (err) {
      console.error('Failed to update reminder time:', err);
      fetchGoals();
    }
  };

  // Update a task's pomodoro sessions target inline
  const handlePomodoroTargetChange = async (taskId, value) => {
    const num = Math.max(0, parseInt(value, 10) || 0);
    try {
      setGoals(prev => prev.map(g => g.id === taskId ? { ...g, pomodoro_sessions_target: num } : g));
      await api.put(`/api/goals/${taskId}`, { pomodoro_sessions_target: num });
    } catch (err) {
      console.error('Failed to update pomodoro target:', err);
      fetchGoals();
    }
  };

  // Toggle Daily Task Complete Checkbox
  const handleToggleComplete = async (taskId, currentStatus) => {
    const nextStatus = currentStatus === 1 ? 0 : 1;
    try {
      setGoals(prev => prev.map(g => g.id === taskId ? { ...g, completed: nextStatus } : g));

      await api.put(`/api/goals/${taskId}`, { completed: nextStatus });
      if (nextStatus === 1) {
        trackEvent('goal_complete', { id: taskId });
        post.onActionComplete('goal_complete');
      }
    } catch (err) {
      console.error('Failed to update task completion:', err);
      fetchGoals();
    }
  };

  // Delete Goal
  const handleDeleteGoal = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this? Deleting a goal will delete all its child targets and tasks!")) return;

    try {
      await api.del(`/api/goals/${id}`);
      cancelTaskReminder(id);
      fetchGoals();
    } catch (err) {
      console.error('Failed to delete goal:', err);
    }
  };

  // Tree Helper Calculations
  const safeGoals = Array.isArray(goals) ? goals : [];
  const lifeGoals = safeGoals.filter(g => g.type === 'life');
  const allWeeklyGoals = safeGoals.filter(g => g.type === 'weekly');
  const allDailyTasks = safeGoals.filter(g => g.type === 'daily');
  const completedDailyTasks = allDailyTasks.filter(t => t.completed === 1);

  const overallProgress = allDailyTasks.length > 0
    ? Math.round((completedDailyTasks.length / allDailyTasks.length) * 100)
    : 0;

  const getWeeklyGoals = (lifeGoalId) => safeGoals.filter(g => g.type === 'weekly' && g.parent_id === lifeGoalId);
  const getDailyTasks = (weeklyGoalId) => safeGoals.filter(g => g.type === 'daily' && g.parent_id === weeklyGoalId);

  const calculateProgress = (parentGoalId, type) => {
    if (type === 'weekly') {
      const tasks = getDailyTasks(parentGoalId);
      if (tasks.length === 0) return 0;
      const completed = tasks.filter(t => t.completed === 1).length;
      return Math.round((completed / tasks.length) * 100);
    } else if (type === 'life') {
      const weeklies = getWeeklyGoals(parentGoalId);
      if (weeklies.length === 0) return 0;
      
      let totalTasks = 0;
      let completedTasks = 0;

      weeklies.forEach(w => {
        const tasks = getDailyTasks(w.id);
        totalTasks += tasks.length;
        completedTasks += tasks.filter(t => t.completed === 1).length;
      });

      if (totalTasks === 0) return 0;
      return Math.round((completedTasks / totalTasks) * 100);
    }
    return 0;
  };

  return (
    <>
    <div className="fade-in-up page-shell goals-page-wrapper">
      {/* ── Page Header ── */}
      <div className="page-header-row goals-header-hero">
        <div className="page-header-block">
          <div className="goals-header-badge">
            <Sparkles size={14} />
            <span>Personal Purpose & Focus</span>
          </div>
          <h1 className="page-title">Goal Tree Planner</h1>
          <p className="page-subtitle">
            Structure long-term ambitions into weekly targets and actionable daily focus routines.
          </p>
        </div>

        <div className="flex-row flex-center gap-3">
          <button
            onClick={() => setShowBuilder(!showBuilder)}
            className="btn btn-secondary goals-builder-toggle-btn"
          >
            <Plus size={16} />
            <span>{showBuilder ? 'Hide Task Manager' : 'Task Manager'}</span>
          </button>
          
          <div className="glass-card reminder-status-pill">
            {hasNotificationPermission === 'granted' ? (
              <>
                <Bell size={16} style={{ color: 'var(--primary-400)' }} />
                <span className="reminder-status-text">Reminders Active</span>
              </>
            ) : (
              <>
                <BellOff size={16} style={{ color: 'var(--text-muted)' }} />
                <button 
                  onClick={requestNotificationPermission} 
                  className="reminder-enable-btn"
                >
                  Enable Reminders
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Companion Message */}
      <div style={{ marginBottom: '1.25rem' }}>
        <CompanionMessage
          text={getPageContext(
            companion.name,
            'goals',
            companion.mood,
            {
              allDone: goals.length > 0 && goals.every(g => g.completed === 1),
              hasTasks: goals.some(g => g.type === 'daily' && g.completed === 0),
            }
          )}
          type={goals.length > 0 && goals.every(g => g.completed === 1) ? 'celebration' : 'nudge'}
          autoDismiss={0}
        />
      </div>

      {/* ── Executive Metrics Summary Strip ── */}
      <div className="goals-metrics-strip">
        <div className="goals-metric-card">
          <div className="goals-metric-icon goals-metric-icon--amber">
            <Target size={18} />
          </div>
          <div className="goals-metric-content">
            <span className="goals-metric-value">{lifeGoals.length}</span>
            <span className="goals-metric-label">Long Term Goals</span>
          </div>
        </div>

        <div className="goals-metric-card">
          <div className="goals-metric-icon goals-metric-icon--teal">
            <Layers size={18} />
          </div>
          <div className="goals-metric-content">
            <span className="goals-metric-value">{allWeeklyGoals.length}</span>
            <span className="goals-metric-label">Weekly Targets</span>
          </div>
        </div>

        <div className="goals-metric-card">
          <div className="goals-metric-icon goals-metric-icon--purple">
            <CheckSquare size={18} />
          </div>
          <div className="goals-metric-content">
            <span className="goals-metric-value">{completedDailyTasks.length} / {allDailyTasks.length}</span>
            <span className="goals-metric-label">Daily Tasks Complete</span>
          </div>
        </div>

        <div className="goals-metric-card goals-metric-card--progress">
          <div className="goals-metric-progress-wrapper">
            <div className="flex-row flex-between" style={{ width: '100%', marginBottom: '0.35rem' }}>
              <span className="goals-metric-label" style={{ fontWeight: 600 }}>Overall Progress</span>
              <span className="goals-metric-pct">{overallProgress}%</span>
            </div>
            <div className="goal-progress-bar-container" style={{ width: '100%', height: '8px' }}>
              <div className="goal-progress-bar" style={{ width: `${overallProgress}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* ── PRIMARY SECTION: Goal Hierarchy Tree (Front & Center!) ── */}
      <section className="goals-main-section">
        <div className="section-header-row">
          <div>
            <h2 className="section-heading-sm">Your Goal Hierarchy</h2>
            <p className="section-sub-text">Interactive breakdown of your long term goals and daily checklists</p>
          </div>
          {lifeGoals.length > 0 && (
            <span className="goals-count-badge">
              {lifeGoals.length} {lifeGoals.length === 1 ? 'Goal' : 'Goals'} Configured
            </span>
          )}
        </div>

        {loading ? (
          <div className="goals-loading-state">
            <div className="loading-spinner"></div>
            <p style={{ marginTop: '0.75rem', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
              Loading your goal structure...
            </p>
          </div>
        ) : error ? (
          <div className="glass-card goals-error-card">
            <p style={{ color: 'var(--danger-500)', marginBottom: '1rem', fontWeight: 600 }}>Failed to load goals.</p>
            <button className="btn btn-primary" onClick={fetchGoals}>Retry</button>
          </div>
        ) : lifeGoals.length > 0 ? (
          <div className="goals-tree-wrapper">
            {lifeGoals.map((lg) => {
              const lifeProgress = calculateProgress(lg.id, 'life');
              const weeklies = getWeeklyGoals(lg.id);
              const isExpanded = expandedNodes[lg.id];

              let totalTasksForLife = 0;
              weeklies.forEach(w => { totalTasksForLife += getDailyTasks(w.id).length; });

              return (
                <div key={lg.id} className={`life-goal-card ${isExpanded ? 'is-expanded' : ''}`}>
                  {/* Life Goal Header Bar */}
                  <div
                    className="life-goal-header"
                    onClick={() => toggleExpand(lg.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') toggleExpand(lg.id); }}
                    aria-expanded={isExpanded}
                  >
                    <div className="life-goal-title-group">
                      <span className={`goal-chevron ${isExpanded ? 'is-open' : ''}`}>
                        <ChevronRight size={18} />
                      </span>
                      <span className="goal-type-badge goal-type-badge--life">
                        <Crosshair size={13} />
                        <span>Long Term Goal</span>
                      </span>
                      <h3 className="life-goal-title">{lg.title}</h3>
                    </div>

                    <div className="life-goal-actions-group">
                      <span className="goal-meta-stats">
                        {weeklies.length} {weeklies.length === 1 ? 'Target' : 'Targets'} · {totalTasksForLife} {totalTasksForLife === 1 ? 'Task' : 'Tasks'}
                      </span>
                      
                      <div className="goal-progress-pill">
                        <div className="goal-progress-bar-container">
                          <div className="goal-progress-bar" style={{ width: `${lifeProgress}%` }} />
                        </div>
                        <span className="goal-progress-value">{lifeProgress}%</span>
                      </div>

                      <button 
                        type="button"
                        className="goal-delete-btn" 
                        onClick={(e) => handleDeleteGoal(lg.id, e)}
                        aria-label={`Delete long term goal: ${lg.title}`}
                        title="Delete Goal"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Weekly Targets Tree Body */}
                  {isExpanded && (
                    <div className="weekly-tree-body">
                      {weeklies.length > 0 ? (
                        weeklies.map((wg) => {
                          const weeklyProgress = calculateProgress(wg.id, 'weekly');
                          const tasks = getDailyTasks(wg.id);
                          const isWgExpanded = expandedNodes[wg.id];

                          return (
                            <div key={wg.id} className="weekly-target-node">
                              {/* Connector Vertical Line */}
                              <div className="tree-connector-line" />

                              <div className="weekly-target-card">
                                <div
                                  className="weekly-target-header"
                                  onClick={() => toggleExpand(wg.id)}
                                  role="button"
                                  tabIndex={0}
                                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') toggleExpand(wg.id); }}
                                  aria-expanded={isWgExpanded}
                                >
                                  <div className="weekly-target-title-group">
                                    <span className={`goal-chevron ${isWgExpanded ? 'is-open' : ''}`}>
                                      <ChevronRight size={16} />
                                    </span>
                                    <span className="goal-type-badge goal-type-badge--weekly">
                                      <CalendarDays size={12} />
                                      <span>Weekly Target</span>
                                    </span>
                                    <h4 className="weekly-target-title">{wg.title}</h4>
                                  </div>

                                  <div className="weekly-target-actions">
                                    <div className="goal-progress-pill goal-progress-pill--sm">
                                      <div className="goal-progress-bar-container" style={{ width: '45px', height: '4px' }}>
                                        <div className="goal-progress-bar" style={{ width: `${weeklyProgress}%` }} />
                                      </div>
                                      <span className="goal-progress-value">{weeklyProgress}%</span>
                                    </div>

                                    <button 
                                      type="button"
                                      className="goal-delete-btn"
                                      onClick={(e) => handleDeleteGoal(wg.id, e)}
                                      aria-label={`Delete weekly target: ${wg.title}`}
                                      title="Delete Target"
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                </div>

                                {/* Daily Tasks Container */}
                                {isWgExpanded && (
                                  <div className="daily-tasks-tree">
                                    {tasks.length > 0 ? (
                                      tasks.map((task) => (
                                        <div key={task.id} className={`daily-task-card ${task.completed === 1 ? 'is-completed' : ''}`}>
                                          <label className="daily-task-checkbox-label">
                                            <input
                                              type="checkbox"
                                              className="task-checkbox"
                                              checked={task.completed === 1}
                                              onChange={() => handleToggleComplete(task.id, task.completed)}
                                            />
                                            <span className="daily-task-name">
                                              {task.title}
                                            </span>
                                          </label>

                                          <div className="daily-task-badges-row">
                                            {task.pomodoro_sessions_target > 0 && (() => {
                                              const rawTarget = task.pomodoro_sessions_target;
                                              const targetMins = rawTarget < 10 ? rawTarget * 25 : rawTarget;
                                              return (
                                                <span className="task-pomodoro-badge">
                                                  ⏱ {task.pomodoro_sessions_done || 0}/{targetMins} min
                                                </span>
                                              );
                                            })()}
                                            
                                            {task.remind_at && (
                                              <span className="task-time-badge">
                                                <Clock size={11} /> {task.remind_at}
                                              </span>
                                            )}
                                          </div>

                                          <div className="daily-task-actions">
                                            <Link
                                              to={`/tools/pomodoro?goalId=${task.id}`}
                                              className="btn btn-secondary daily-task-focus-btn"
                                              title="Start Pomodoro Focus Session"
                                            >
                                              <Timer size={13} style={{ color: 'var(--primary-400)' }} />
                                              <span>Focus</span>
                                            </Link>

                                            <div className="daily-task-input-group" title="Target Focus Minutes (e.g. 50)">
                                              <span className="daily-task-input-icon">⏱</span>
                                              <input
                                                type="number"
                                                min="0"
                                                max="300"
                                                step="5"
                                                className="form-input daily-task-number-input"
                                                value={task.pomodoro_sessions_target < 10 && task.pomodoro_sessions_target > 0 ? task.pomodoro_sessions_target * 25 : (task.pomodoro_sessions_target || 0)}
                                                onChange={(e) => handlePomodoroTargetChange(task.id, e.target.value)}
                                              />
                                            </div>

                                            <input
                                              type="time"
                                              className="form-input daily-task-time-input"
                                              value={task.remind_at || ''}
                                              onChange={(e) => handleRemindAtChange(task.id, e.target.value)}
                                              title="Reminder time"
                                            />

                                            <button
                                              type="button"
                                              onClick={(e) => handleDeleteGoal(task.id, e)}
                                              aria-label={`Delete task: ${task.title}`}
                                              className="goal-delete-btn"
                                            >
                                              <Trash2 size={13} />
                                            </button>
                                          </div>
                                        </div>
                                      ))
                                    ) : (
                                      <div className="empty-tasks-placeholder">
                                        <span>No daily tasks configured under this target yet.</span>
                                      </div>
                                    )}

                                    {/* Inline Quick Add Task Row */}
                                    <div className="inline-add-task-row">
                                      <input
                                        type="text"
                                        className="form-input inline-add-task-input"
                                        placeholder="+ Quick add daily task..."
                                        value={inlineTaskInput[wg.id] || ''}
                                        onChange={(e) => setInlineTaskInput({ ...inlineTaskInput, [wg.id]: e.target.value })}
                                        onKeyDown={(e) => { if (e.key === 'Enter') handleInlineAddDailyTask(wg.id); }}
                                      />
                                      {inlineTaskInput[wg.id]?.trim() && (
                                        <button
                                          type="button"
                                          className="btn btn-primary btn-sm inline-add-task-btn"
                                          onClick={() => handleInlineAddDailyTask(wg.id)}
                                        >
                                          <Plus size={14} /> Add
                                        </button>
                                      )}
                                    </div>

                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="weekly-empty-state">
                          <p>No weekly targets defined for this long term goal. Use the Task Manager below or builder to create one!</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="glass-card goals-hero-empty-state">
            <div className="empty-state-icon-circle">
              <Target size={36} />
            </div>
            <h3>Your goal hierarchy is currently empty</h3>
            <p>
              Build your first Long Term Goal using the Task Manager below to start structuring your ambitions into weekly targets and daily focus tasks.
            </p>
          </div>
        )}
      </section>

      {/* ── SECONDARY SECTION: Goal Creation Studio (Horizontal Builder) ── */}
      {showBuilder && (
        <section className="goals-pipeline-section fade-in-up">
          <div className="section-header-row">
            <div>
              <h2 className="section-heading-sm">Task Manager</h2>
              <p className="section-sub-text">Structured 3-step creation flow for Long Term Goals, Weekly Targets & Daily Tasks</p>
            </div>
          </div>

          <div className="goals-pipeline-container">
            {/* Step 1: Life Goal */}
            <div className="pipeline-step-card">
              <div className="pipeline-step-header">
                <div className="pipeline-step-badge">01</div>
                <div>
                  <h3 className="pipeline-step-title">Create Long Term Goal</h3>
                  <span className="pipeline-step-desc">Long-term vision & purpose</span>
                </div>
              </div>

              <form onSubmit={handleAddLifeGoal} className="pipeline-step-form">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="pipeline-form-label">Goal Category</label>
                  <CustomSelect
                    value={newLifeGoalCategory}
                    onChange={(val) => setNewLifeGoalCategory(val)}
                    placeholder="Select Category"
                    options={[
                      { value: 'Career & Skills', label: 'Career & Skills' },
                      { value: 'Health & Wellbeing', label: 'Health & Wellbeing' },
                      { value: 'Personal Growth', label: 'Personal Growth' },
                      { value: 'Finance & Wealth', label: 'Finance & Wealth' },
                      { value: 'Creative & Hobbies', label: 'Creative & Hobbies' }
                    ]}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="pipeline-form-label">Goal Title</label>
                  <input
                    type="text"
                    className="form-input pipeline-input"
                    placeholder="e.g. Master React Projects"
                    value={newLifeGoal}
                    onChange={(e) => setNewLifeGoal(e.target.value)}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="pipeline-form-label">Time Horizon</label>
                  <CustomSelect
                    value={newLifeGoalHorizon}
                    onChange={(val) => setNewLifeGoalHorizon(val)}
                    placeholder="Select Horizon"
                    options={[
                      { value: '6 Months', label: '6 Months' },
                      { value: '1 Year', label: '1 Year' },
                      { value: '3 Years', label: '3 Years' },
                      { value: '5 Years+', label: '5 Years+' }
                    ]}
                  />
                </div>

                <button type="submit" className="btn pipeline-submit-btn" disabled={!newLifeGoal.trim()}>
                  <Plus size={16} />
                  <span>Create Long Term Goal</span>
                </button>
              </form>
            </div>

            {/* Connecting Flow Arrow 1 */}
            <div className="pipeline-connector" aria-hidden="true">
              <div className="pipeline-connector-line" />
              <div className="pipeline-connector-pill">
                <ArrowRight size={14} />
              </div>
              <div className="pipeline-connector-line" />
            </div>

            {/* Step 2: Weekly Target */}
            <div className="pipeline-step-card">
              <div className="pipeline-step-header">
                <div className="pipeline-step-badge">02</div>
                <div>
                  <h3 className="pipeline-step-title">Weekly Target</h3>
                  <span className="pipeline-step-desc">Breakdown into weekly milestones</span>
                </div>
              </div>

              <form onSubmit={handleAddWeeklyGoal} className="pipeline-step-form">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="pipeline-form-label">Parent Long Term Goal</label>
                  <CustomSelect
                    value={selectedLifeGoalId}
                    onChange={(val) => setSelectedLifeGoalId(val)}
                    placeholder="Select Parent Long Term Goal"
                    options={lifeGoals.map(lg => ({ value: lg.id, label: lg.title }))}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="pipeline-form-label">Target Description</label>
                  <input
                    type="text"
                    className="form-input pipeline-input"
                    placeholder="e.g. Learn React hooks & state"
                    value={newWeeklyGoal}
                    onChange={(e) => setNewWeeklyGoal(e.target.value)}
                  />
                </div>

                <button
                  type="submit"
                  className="btn pipeline-submit-btn"
                  disabled={!selectedLifeGoalId || !newWeeklyGoal.trim()}
                >
                  <Plus size={16} />
                  <span>Create Weekly Target</span>
                </button>
              </form>
            </div>

            {/* Connecting Flow Arrow 2 */}
            <div className="pipeline-connector" aria-hidden="true">
              <div className="pipeline-connector-line" />
              <div className="pipeline-connector-pill">
                <ArrowRight size={14} />
              </div>
              <div className="pipeline-connector-line" />
            </div>

            {/* Step 3: Daily Task */}
            <div className="pipeline-step-card">
              <div className="pipeline-step-header">
                <div className="pipeline-step-badge">03</div>
                <div>
                  <h3 className="pipeline-step-title">Create Daily Task</h3>
                  <span className="pipeline-step-desc">Actionable items for today</span>
                </div>
              </div>

              <form onSubmit={handleAddDailyTask} className="pipeline-step-form">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="pipeline-form-label">Parent Weekly Target</label>
                  <CustomSelect
                    value={selectedWeeklyGoalId}
                    onChange={(val) => setSelectedWeeklyGoalId(val)}
                    placeholder="Select Parent Target"
                    options={allWeeklyGoals.map(wg => ({ value: wg.id, label: wg.title }))}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="pipeline-form-label">Task Description</label>
                  <input
                    type="text"
                    className="form-input pipeline-input"
                    placeholder="e.g. Code custom hook for 30 min"
                    value={newDailyTask}
                    onChange={(e) => setNewDailyTask(e.target.value)}
                  />
                </div>

                <div className="pipeline-params-grid">
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="pipeline-form-label">
                      <Clock size={11} /> Remind Time
                    </label>
                    <input
                      type="time"
                      className="form-input pipeline-input"
                      value={newDailyRemindAt}
                      onChange={(e) => setNewDailyRemindAt(e.target.value)}
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="pipeline-form-label">
                      <Timer size={11} /> Pomodoros
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="10"
                      className="form-input pipeline-input"
                      value={newDailyPomodoroTarget}
                      onChange={(e) => setNewDailyPomodoroTarget(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn pipeline-submit-btn"
                  disabled={!selectedWeeklyGoalId || !newDailyTask.trim()}
                >
                  <Plus size={16} />
                  <span>Create Daily Task</span>
                </button>
              </form>
            </div>
          </div>
        </section>
      )}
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
    </>
  );
};

export default Goals;
