// One-off sanity check that all the new server modules load and export the
// surface the route handlers in server.js depend on.
const path = require('path');
const serverRoot = path.join(__dirname, '..', 'server');

function check(label, mod, expected) {
  const keys = Object.keys(mod);
  const missing = expected.filter(k => typeof mod[k] === 'undefined');
  if (missing.length) {
    console.log(`FAIL ${label}: missing ${missing.join(', ')}`);
  } else {
    console.log(`OK   ${label} (${keys.length} exports)`);
  }
}

check('telemetry',         require(path.join(serverRoot, 'lib/telemetry.js')),         ['recordEvent']);
check('adapter',           require(path.join(serverRoot, 'db/adapter.js')),            ['insertEvent','eventStats','getIntakeProfile','listProfileQuestions','listProfileAnswers','recordProfileAnswer','recordEmaResponse','countEmaToday','listEmaRecent','recordScale','getScaleForWeek','listScales','logState','latestState','getDailyRecords']);
check('profilingQueue',    require(path.join(serverRoot, 'lib/profilingQueue.js')),    ['pickNextMissing','pickScaleForWeek','isoWeekStart','SCALE_ROTATION']);
check('ema',               require(path.join(serverRoot, 'lib/ema.js')),               ['shouldFireEMA','countEmaByDay','DAILY_CAP','COOLDOWN_MIN']);
check('stateEngine',       require(path.join(serverRoot, 'lib/stateEngine.js')),       ['inferState','buildBundle','STATES','SCORE_BANDS','WEIGHTS']);
check('dailyRollup',       require(path.join(serverRoot, 'jobs/dailyRollup.js')),      ['computeDailyRecord','rollupAllUsers','scheduleNightly','dayKey']);
check('scales (registry)', require(path.join(serverRoot, 'scales')),                   ['SCALES','getScale','listScales']);
check('scales/phq9',       require(path.join(serverRoot, 'scales/phq9.js')),           ['score','band','BANDS','isCrisis']);
check('scales/gad7',       require(path.join(serverRoot, 'scales/gad7.js')),           ['score','band','BANDS']);
check('scales/pss',        require(path.join(serverRoot, 'scales/pss.js')),            ['score','band','BANDS']);
check('exportRows',        require(path.join(serverRoot, 'lib/exportRows.js')),        ['renderCsvExport','buildExportRows','HEADERS']);
