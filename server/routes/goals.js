const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const { getDatabaseConnection } = require('../db');
const adapter = require('../db/adapter');
const questionEngine = require('../questionEngine');
const { computeInsightCards } = require('../insightTemplates');
const telemetry = require('../lib/telemetry');
const profilingQueue = require('../lib/profilingQueue');
const ema = require('../lib/ema');
const stateEngine = require('../lib/stateEngine');
const dailyRollup = require('../jobs/dailyRollup');
const phq9 = require('../scales/phq9');
const gad7 = require('../scales/gad7');
const pss = require('../scales/pss');
const { renderCsvExport, buildExportRows } = require('../lib/exportRows');
const scales = require('../scales');
const { recordEvent } = telemetry;
const { computeDailyRecord, rollupAllUsers, scheduleNightly } = dailyRollup;
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const JWT_SECRET = process.env.JWT_SECRET || 'ebondhu-secret-key-for-university-project';
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// Get All Goals for User
router.get('/api/goals', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const goals = await db.all(
      'SELECT * FROM goals WHERE user_id = ? ORDER BY created_at ASC',
      [req.user.id]
    );
    res.json(goals);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create A Goal/Task
router.post('/api/goals', authenticateToken, async (req, res) => {
  const { id, title, type, parent_id, due_date, remind_at } = req.body;
  if (!id || !title || !type) {
    return res.status(400).json({ error: 'Goal id, title and type are required' });
  }

  try {
    const db = await getDatabaseConnection();
    await db.run(
      'INSERT INTO goals (id, user_id, title, type, parent_id, completed, due_date, remind_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?)',
      [id, req.user.id, title, type, parent_id || null, due_date || null, remind_at || null]
    );

    res.status(201).json({ id, user_id: req.user.id, title, type, parent_id, completed: 0, due_date, remind_at: remind_at || null });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update Goal Status / Title
router.put('/api/goals/:id', authenticateToken, async (req, res) => {
  const { completed, title, due_date, remind_at } = req.body;
  const { id } = req.params;

  try {
    const db = await getDatabaseConnection();
    const goal = await db.get('SELECT * FROM goals WHERE id = ? AND user_id = ?', [id, req.user.id]);
    if (!goal) return res.status(404).json({ error: 'Goal not found' });

    const newCompleted = completed !== undefined ? completed : goal.completed;
    const newTitle = title !== undefined ? title : goal.title;
    const newDueDate = due_date !== undefined ? due_date : goal.due_date;
    const newRemindAt = remind_at !== undefined ? remind_at : goal.remind_at;

    await db.run(
      'UPDATE goals SET completed = ?, title = ?, due_date = ?, remind_at = ? WHERE id = ?',
      [newCompleted, newTitle, newDueDate, newRemindAt, id]
    );

    res.json({ message: 'Goal updated successfully', goal: { ...goal, completed: newCompleted, title: newTitle, due_date: newDueDate, remind_at: newRemindAt } });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete A Goal (Cascade deletes child goals automatically due to schema setup)
router.delete('/api/goals/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  try {
    const db = await getDatabaseConnection();
    const result = await db.run('DELETE FROM goals WHERE id = ? AND user_id = ?', [id, req.user.id]);
    if (result.changes === 0) return res.status(404).json({ error: 'Goal not found' });
    res.json({ message: 'Goal deleted successfully' });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
