const checkins = require('../models/checkins');
const { invalid } = require('../utils/errors');
const { weekStart } = require('../utils/time');

const save = async (req, res) => {
  const mood = Number(req.body.mood);
  if (![1, 2, 3, 4].includes(mood)) throw invalid('Pick how last week went.');

  await checkins.save(req.user.id, weekStart(), {
    mood,
    focus: String(req.body.focus || '').trim().slice(0, 300),
    worry: String(req.body.worry || '').trim().slice(0, 500)
  });
  res.json({ ok: true });
};

module.exports = { save };
