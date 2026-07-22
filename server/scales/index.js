// Scale registry — exposes the three supported scales by key so the route
// layer can stay generic ("score this scale for this week").

const PHQ9 = require('./phq9');
const GAD7 = require('./gad7');
const PSS  = require('./pss');

const SCALES = {
  PHQ9: { ...PHQ9 },
  GAD7: { ...GAD7 },
  PSS:  { ...PSS  }
};

function getScale(key) {
  return SCALES[key] || null;
}

function listScales() {
  return Object.entries(SCALES).map(([key, def]) => ({
    key,
    questions: def.QUESTIONS,
    count: def.QUESTIONS.length
  }));
}

module.exports = { SCALES, getScale, listScales };