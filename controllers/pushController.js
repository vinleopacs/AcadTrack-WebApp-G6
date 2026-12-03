const push = require('../models/push');
const pushUtil = require('../utils/push');
const users = require('../models/users');
const { invalid } = require('../utils/errors');

const key = (req, res) => res.json({ key: pushUtil.key() });

const subscribe = async (req, res) => {
  const s = req.body.subscription || {};
  if (!/^https:\/\//.test(s.endpoint || '') || !s.keys || !s.keys.p256dh || !s.keys.auth) throw invalid('Could not turn on notifications.');
  await push.save(req.user.id, s);
  res.status(201).json({ ok: true });
};

const unsubscribe = async (req, res) => {
  if (req.body.endpoint) await push.remove(String(req.body.endpoint));
  res.json({ ok: true });
};

const acceptTerms = async (req, res) => {
  await users.acceptTerms(req.user.id);
  res.json({ ok: true });
};

module.exports = { key, subscribe, unsubscribe, acceptTerms };
