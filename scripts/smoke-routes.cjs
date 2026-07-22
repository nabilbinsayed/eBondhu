// Smoke test: hit each new route once to confirm wiring.
const http = require('http');
const serverRoot = require('path').join(__dirname, '..', 'server');
const adapter = require(serverRoot + '/db/adapter.js');

function req(opts, body) {
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port: 5000, ...opts }, res => {
      let chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    });
    r.on('error', reject);
    if (body) r.write(body);
    r.end();
  });
}

async function getToken() {
  // Reuse the same shortcut the dev server uses: sign a JWT for the first
  // user we find. (Tests/dev only; do NOT use in prod.)
  const jwt = require(serverRoot.replace(/server$/, 'server') + '/../node_modules/jsonwebtoken');
  const { getDatabaseConnection } = require(serverRoot + '/db.js');
  const db = await getDatabaseConnection();
  const user = await db.get('SELECT id, email FROM users LIMIT 1');
  if (!user) return null;
  const secret = process.env.JWT_SECRET || 'ebondhu-secret-key-for-university-project';
  return { token: jwt.sign({ id: user.id, email: user.email }, secret, { expiresIn: '1h' }), userId: user.id };
}

(async () => {
  const t = await getToken();
  if (!t) { console.log('no users seeded yet; aborting smoke test'); return; }
  const auth = { Authorization: 'Bearer ' + t.token };
  const checks = [
    { label: 'GET /health',                opts: { method: 'GET',  path: '/health' } },
    { label: 'GET /api/scales (no auth)',  opts: { method: 'GET',  path: '/api/scales' } },
    { label: 'GET /api/scales (authed)',   opts: { method: 'GET',  path: '/api/scales', headers: auth } },
    { label: 'GET /api/scales/this-week',  opts: { method: 'GET',  path: '/api/scales/this-week', headers: auth } },
    { label: 'GET /api/profile/queue',     opts: { method: 'GET',  path: '/api/profile/queue', headers: auth } },
    { label: 'GET /api/state',             opts: { method: 'GET',  path: '/api/state', headers: auth } },
    { label: 'GET /api/insights/daily',    opts: { method: 'GET',  path: '/api/insights/daily', headers: auth } },
    { label: 'GET /api/insights/export?format=csv',  opts: { method: 'GET',  path: '/api/insights/export?format=csv', headers: auth } },
    { label: 'GET /api/insights/export?format=json', opts: { method: 'GET',  path: '/api/insights/export?format=json', headers: auth } },
    { label: 'GET /api/events/stats',      opts: { method: 'GET',  path: '/api/events/stats', headers: auth } },
    { label: 'GET /api/admin/wellness-states', opts: { method: 'GET', path: '/api/admin/wellness-states', headers: auth } },
    { label: 'POST /api/events (no body)', opts: { method: 'POST', path: '/api/events', headers: { ...auth, 'Content-Type': 'application/json' }, body: '{}' } },
    { label: 'POST /api/events (ok)',      opts: { method: 'POST', path: '/api/events', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'app_open', payload: { via: 'smoke-test' } }) } },
    { label: 'POST /api/ema/should-fire',  opts: { method: 'POST', path: '/api/ema/should-fire', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ triggerEventType: 'pomodoro_complete' }) } },
    { label: 'POST /api/scales/answer',    opts: { method: 'POST', path: '/api/scales/answer', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ scaleKey: 'phq9', answers: [0,0,0,0,0,0,0,0,0] }) } },
  ];
  for (const c of checks) {
    try {
      const r = await req({ method: c.opts.method, path: c.opts.path, headers: c.opts.headers || {} }, c.opts.body);
      const preview = r.body.length > 200 ? r.body.slice(0, 200) + '…' : r.body;
      console.log(`[${r.status}] ${c.label} :: ${preview}`);
    } catch (e) {
      console.log(`[ERR] ${c.label} :: ${e.message}`);
    }
  }
})();
