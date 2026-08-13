const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('./server');
const { getDatabaseConnection } = require('./db');

test('API Integration Tests', async (t) => {
  // Ensure DB connection is initialized
  await getDatabaseConnection();

  await t.test('GET /health returns status ok', async () => {
    const res = await request(app).get('/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
  });

  await t.test('GET /api/goals without token returns 401 Unauthorized', async () => {
    const res = await request(app).get('/api/goals');
    assert.equal(res.status, 401);
    assert.equal(res.body.error, 'Access token missing');
  });

  await t.test('GET /api/admin/crises without token returns 401 Unauthorized', async () => {
    const res = await request(app).get('/api/admin/crises');
    assert.equal(res.status, 401);
  });

  await t.test('POST /api/auth/register handles missing parameters gracefully', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'test@example.com' });
    assert.equal(res.status, 400);
    assert.match(res.body.error, /required/i);
  });

  await t.test('User registration and authenticated route access flow', async () => {
    const testEmail = `testuser-${Date.now()}@ebondhu-test.org`;
    const regRes = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Test User',
        email: testEmail,
        password: 'password123'
      });
    assert.equal(regRes.status, 200);
    assert.ok(regRes.body.token);
    assert.ok(regRes.body.user);

    const token = regRes.body.token;

    // Authenticated GET /api/goals
    const goalsRes = await request(app)
      .get('/api/goals')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(goalsRes.status, 200);
    assert.ok(Array.isArray(goalsRes.body));

    // Non-admin token accessing /api/admin/crises returns 403 Forbidden
    const adminRes = await request(app)
      .get('/api/admin/crises')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(adminRes.status, 403);
    assert.match(adminRes.body.error, /Admin/i);
  });
});
