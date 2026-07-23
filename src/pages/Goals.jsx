import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import {
  getPermission,
  requestPermission as requestReminderPermission,
  rescheduleAll,
  cancelTaskReminder
} from '../utils/reminders';
import { Target, Plus, Trash2, ChevronDown, ChevronRight, Bell, BellOff, CheckCircle2, Clock } from 'lucide-react';
import { trackEvent } from '../services/telemetry';
import { usePostCoreAction } from '../hooks/usePostCoreAction';
import { ProfilingPrompt } from '../components/ProfilingPrompt';
import { EmaPrompt } from '../components/EmaPrompt';

const Goals = () => {
  const { token } = useAuth();
  const [goals, setGoals] = useState([]);
  const post = usePostCoreAction();
  const [expandedNodes, setExpandedNodes] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // Form inputs
  const [newLifeGoal, setNewLifeGoal] = useState('');
  const [newWeeklyGoal, setNewWeeklyGoal] = useState('');
  const [selectedLifeGoalId, setSelectedLifeGoalId] = useState('');
  const [newDailyTask, setNewDailyTask] = useState('');
  const [selectedWeeklyGoalId, setSelectedWeeklyGoalId] = useState('');
  const [newDailyRemindAt, setNewDailyRemindAt] = useState('09:00');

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
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchGoals();
    setHasNotificationPermission(getPermission());
  }, [fetchGoals]);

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
        type: 'life'
      });
      setNewLifeGoal('');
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
      setExpandedNodes(prev => ({ ...prev, [selectedLifeGoalId]: true }));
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
        remind_at: newDailyRemindAt
      });
      setNewDailyTask('');
      setExpandedNodes(prev => ({ ...prev, [selectedWeeklyGoalId]: true }));
      fetchGoals();
    } catch (err) {
      console.error('Failed to add daily task:', err);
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

  // Toggle Daily Task Complete Checkbox
  const handleToggleComplete = async (taskId, currentStatus) => {
    const nextStatus = currentStatus === 1 ? 0 : 1;
    try {
      // Optimistic update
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
    e.stopPropagation(); // don't toggle collapse
    if (!window.confirm("Are you sure you want to delete this? Deleting a goal will delete all its child tasks!")) return;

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
  const getWeeklyGoals = (lifeGoalId) => safeGoals.filter(g => g.type === 'weekly' && g.parent_id === lifeGoalId);
  const getDailyTasks = (weeklyGoalId) => safeGoals.filter(g => g.type === 'daily' && g.parent_id === weeklyGoalId);

  // Calculates completion progress percentage for any parent node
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
    <div className="fade-in-up page-shell">
      {/* Title */}
      <div className="page-header-row">
        <div className="page-header-block">
          <h1 className="page-title">Goal Tree Planner</h1>
          <p className="page-subtitle">
            Organize your life goals, outline weekly targets, and complete daily tasks.
          </p>
        </div>
        
        {/* Reminders Panel */}
        <div className="glass-card reminder-status-pill">
          {hasNotificationPermission === 'granted' ? (
            <>
              <Bell size={18} style={{ color: 'var(--primary-400)' }} />
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Reminders Active</span>
            </>
          ) : (
            <>
              <BellOff size={18} style={{ color: 'var(--text-muted)' }} />
              <button 
                onClick={requestNotificationPermission} 
                style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--primary-500)', cursor: 'pointer' }}
              >
                Enable Reminders
              </button>
            </>
          )}
        </div>
      </div>

      <div className="goals-grid">
        
        {/* LEFT COLUMN: Goals Tree */}
        <div className="flex-col gap-4">
          <h2 className="section-heading-sm">Your Goal Hierarchy</h2>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '3rem' }}>
              <div className="loading-spinner" style={{ marginInline: 'auto' }}></div>
            </div>
          ) : error ? (
            <div className="glass-card" style={{ padding: '2rem', textAlign: 'center', border: '1px solid var(--danger-500)' }}>
              <p style={{ color: 'var(--danger-500)', marginBottom: '1rem', fontWeight: 600 }}>Failed to load goals.</p>
              <button className="btn btn-primary" onClick={fetchGoals}>Retry</button>
            </div>
          ) : lifeGoals.length > 0 ? (
            <div className="goals-tree">
              {lifeGoals.map((lg) => {
                const lifeProgress = calculateProgress(lg.id, 'life');
                const weeklies = getWeeklyGoals(lg.id);
                const isExpanded = expandedNodes[lg.id];

                return (
                  <div key={lg.id} className="life-goal-item">
                    {/* Life Goal Header */}
                    <button
                      type="button"
                      className="goal-header"
                      onClick={() => toggleExpand(lg.id)}
                      aria-expanded={isExpanded}
                      aria-controls={`weekly-goals-${lg.id}`}
                      style={{ width: '100%', background: 'none', border: 'none', textAlign: 'left' }}
                    >
                      <div className="goal-title-wrapper">
                        {isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                        <Target size={18} style={{ color: 'var(--accent-400)' }} />
                        <span style={{ fontWeight: 700, fontSize: '1.05rem' }}>{lg.title}</span>
                      </div>
                      
                      <div className="flex-row flex-center gap-4">
                        <div className="flex-row flex-center gap-2">
                          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>{lifeProgress}%</span>
                          <div className="goal-progress-bar-container">
                            <div className="goal-progress-bar" style={{ width: `${lifeProgress}%` }} />
                          </div>
                        </div>
                        <button 
                          type="button"
                          className="btn btn-secondary btn-icon" 
                          style={{ padding: '0.3rem' }}
                          onClick={(e) => handleDeleteGoal(lg.id, e)}
                          aria-label={`Delete life goal: ${lg.title}`}
                        >
                          <Trash2 size={14} style={{ color: 'var(--danger)' }} />
                        </button>
                      </div>
                    </button>

                    {/* Weekly Goals Wrapper */}
                    {isExpanded && (
                      <div id={`weekly-goals-${lg.id}`} className="weekly-goals-container">
                        {weeklies.length > 0 ? (
                          weeklies.map((wg) => {
                            const weeklyProgress = calculateProgress(wg.id, 'weekly');
                            const tasks = getDailyTasks(wg.id);
                            const isWgExpanded = expandedNodes[wg.id];

                            return (
                              <div key={wg.id} className="weekly-goal-item">
                                <button 
                                  type="button"
                                  className="weekly-goal-header"
                                  onClick={() => toggleExpand(wg.id)}
                                  aria-expanded={isWgExpanded}
                                  aria-controls={`daily-tasks-${wg.id}`}
                                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', width: '100%', background: 'none', border: 'none', textStyle: 'inherit' }}
                                >
                                  <div className="flex-row flex-center gap-2">
                                    {isWgExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                                    <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>{wg.title}</span>
                                  </div>

                                  <div className="flex-row flex-center gap-3">
                                    <div className="flex-row flex-center gap-1">
                                      <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)' }}>{weeklyProgress}%</span>
                                      <div className="goal-progress-bar-container" style={{ width: '60px', height: '4px' }}>
                                        <div className="goal-progress-bar" style={{ width: `${weeklyProgress}%` }} />
                                      </div>
                                    </div>
                                    <button 
                                      type="button"
                                      className="btn btn-secondary btn-icon" 
                                      style={{ padding: '0.2rem' }}
                                      onClick={(e) => handleDeleteGoal(wg.id, e)}
                                      aria-label={`Delete weekly target: ${wg.title}`}
                                    >
                                      <Trash2 size={12} style={{ color: 'var(--danger)' }} />
                                    </button>
                                  </div>
                                </button>

                                {/* Daily Tasks Wrapper */}
                                {isWgExpanded && (
                                  <div id={`daily-tasks-${wg.id}`} className="daily-tasks-container">
                                    {tasks.length > 0 ? (
                                      tasks.map((task) => (
                                        <div key={task.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBlock: '0.2rem', gap: '0.5rem' }}>
                                          <label className="task-checkbox-item" style={{ cursor: 'pointer', flex: 1 }}>
                                            <input
                                              type="checkbox"
                                              className="task-checkbox"
                                              checked={task.completed === 1}
                                              onChange={() => handleToggleComplete(task.id, task.completed)}
                                            />
                                            <span>{task.title}</span>
                                          </label>

                                          <input
                                            type="time"
                                            className="form-input"
                                            value={task.remind_at || ''}
                                            onChange={(e) => handleRemindAtChange(task.id, e.target.value)}
                                            style={{ fontSize: '0.7rem', padding: '0.2rem 0.4rem', width: '90px' }}
                                            title="Reminder time"
                                          />

                                          <button
                                            type="button"
                                            onClick={(e) => handleDeleteGoal(task.id, e)}
                                            aria-label={`Delete daily task: ${task.title}`}
                                            style={{ cursor: 'pointer', color: 'var(--text-muted)', background: 'none', border: 'none' }}
                                          >
                                            <Trash2 size={12} />
                                          </button>
                                        </div>
                                      ))
                                    ) : (
                                      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic', paddingLeft: '1.5rem', marginTop: '0.25rem' }}>
                                        No daily tasks. Add one below!
                                      </p>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })
                        ) : (
                          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', fontStyle: 'italic' }}>
                            No weekly targets defined. Use the sidebar menu to add one!
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="glass-card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
              <p>Your goal board is empty. Build your first Life Goal to get started!</p>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Add Forms */}
        <div className="flex-col gap-6">
          <h2 className="section-heading-sm">Task Manager</h2>

          {/* 1. Add Life Goal Card */}
          <div className="glass-card" style={{ padding: '1.25rem' }}>
            <h4 style={{ fontWeight: 600, fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
              <Target size={16} style={{ color: 'var(--accent-400)' }} />
              <span>Create Life Goal</span>
            </h4>
            <form onSubmit={handleAddLifeGoal}>
              <div className="flex-row gap-2">
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="e.g. Master React Projects" 
                  value={newLifeGoal}
                  onChange={(e) => setNewLifeGoal(e.target.value)}
                  style={{ fontSize: '0.85rem' }}
                />
                <button type="submit" className="btn btn-primary" style={{ padding: '0.5rem 1rem' }}>
                  <Plus size={16} />
                </button>
              </div>
            </form>
          </div>

          {/* 2. Add Weekly Goal Card */}
          <div className="glass-card" style={{ padding: '1.25rem' }}>
            <h4 style={{ fontWeight: 600, fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
              <Target size={16} style={{ color: 'var(--primary-400)' }} />
              <span>Create Weekly Target</span>
            </h4>
            <form onSubmit={handleAddWeeklyGoal}>
              <div className="form-group" style={{ marginBottom: '0.75rem' }}>
                <label className="form-label" style={{ fontSize: '0.75rem' }}>Parent Life Goal</label>
                <select 
                  className="form-input" 
                  value={selectedLifeGoalId}
                  onChange={(e) => setSelectedLifeGoalId(e.target.value)}
                  style={{ fontSize: '0.85rem', padding: '0.5rem' }}
                >
                  <option value="">-- Choose Goal --</option>
                  {lifeGoals.map(lg => (
                    <option key={lg.id} value={lg.id}>{lg.title}</option>
                  ))}
                </select>
              </div>
              <div className="flex-row gap-2">
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="e.g. Learn React hooks" 
                  value={newWeeklyGoal}
                  onChange={(e) => setNewWeeklyGoal(e.target.value)}
                  style={{ fontSize: '0.85rem' }}
                />
                <button 
                  type="submit" 
                  className="btn btn-primary" 
                  style={{ padding: '0.5rem 1rem' }}
                  disabled={!selectedLifeGoalId}
                >
                  <Plus size={16} />
                </button>
              </div>
            </form>
          </div>

          {/* 3. Add Daily Task Card */}
          <div className="glass-card" style={{ padding: '1.25rem' }}>
            <h4 style={{ fontWeight: 600, fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
              <CheckCircle2 size={16} style={{ color: 'var(--primary-400)' }} />
              <span>Create Daily Task</span>
            </h4>
            <form onSubmit={handleAddDailyTask}>
              <div className="form-group" style={{ marginBottom: '0.75rem' }}>
                <label className="form-label" style={{ fontSize: '0.75rem' }}>Parent Weekly Target</label>
                <select
                  className="form-input"
                  value={selectedWeeklyGoalId}
                  onChange={(e) => setSelectedWeeklyGoalId(e.target.value)}
                  style={{ fontSize: '0.85rem', padding: '0.5rem' }}
                >
                  <option value="">-- Choose Target --</option>
                  {safeGoals.filter(g => g.type === 'weekly').map(wg => (
                    <option key={wg.id} value={wg.id}>{wg.title}</option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Code for 30 minutes"
                  value={newDailyTask}
                  onChange={(e) => setNewDailyTask(e.target.value)}
                  style={{ fontSize: '0.85rem' }}
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ padding: '0.5rem 1rem' }}
                  disabled={!selectedWeeklyGoalId}
                >
                  <Plus size={16} />
                </button>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Clock size={12} /> Remind me at
                </label>
                <input
                  type="time"
                  className="form-input"
                  value={newDailyRemindAt}
                  onChange={(e) => setNewDailyRemindAt(e.target.value)}
                  style={{ fontSize: '0.85rem', padding: '0.5rem' }}
                />
              </div>
            </form>
          </div>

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
    </>
  );
}
export default Goals;
