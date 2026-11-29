const bcrypt = require('bcryptjs');
const users = require('../models/users');
const classes = require('../models/classes');
const notifications = require('../models/notifications');
const { invalid, forbidden, notFound, required } = require('../utils/errors');
const { deadlineReminders } = require('../utils/reminders');
const push = require('../utils/push');

const ROLES = ['Student', 'Teacher', 'Admin'];
const THEMES = ['system', 'light', 'dark'];
const PHOTO = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;

const create = async (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 150);
  const email = String(req.body.email || '').trim().toLowerCase();
  const role = req.body.role;
  const password = String(req.body.password || '');

  required(name, email);

  if (!/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(email)) throw invalid('Enter a valid email.');
  if (!ROLES.includes(role)) throw invalid('Choose a role.');
  if (password.length < 8) throw invalid('Password must be at least 8 characters.');
  if (await users.findByEmail(email)) throw invalid('That email is already in use.');

  await users.create({ name, email, role, passwordHash: await bcrypt.hash(password, 10) });
  res.status(201).json({ ok: true });
};

const setPassword = async (req, res) => {
  const password = String(req.body.password || '');
  if (password.length < 8) throw invalid('Password must be at least 8 characters.');
  await users.setPassword(req.params.id, await bcrypt.hash(password, 10));
  res.json({ ok: true });
};

const setRole = async (req, res) => {
  const role = req.body.role;
  const u = await users.findById(req.params.id);

  if (!u) throw notFound('User not found.');
  if (!ROLES.includes(role)) throw invalid('Choose a role.');
  if (u.id === req.user.id) throw forbidden('You cannot change your own role.');

  if (u.role === 'Teacher' && role !== 'Teacher') {
    const n = await classes.countForTeacher(u.id);
    if (n) throw invalid(`${u.name} still handles ${n} class${n === 1 ? '' : 'es'}. Give their classes to another teacher on the Classes page first.`);
  }

  await users.setRole(u.id, role);
  res.json({ ok: true });
};

const toggle = async (req, res) => {
  if (Number(req.params.id) === req.user.id) throw forbidden('You cannot deactivate your own account.');
  await users.toggle(req.params.id);
  res.json({ ok: true });
};

const updateLook = async (req, res) => {
  const { theme, accent } = req.body;
  if (!THEMES.includes(theme)) throw invalid('Choose a theme.');
  if (!Number.isInteger(accent) || accent < 0 || accent > 5) throw invalid('Choose a color.');
  await users.setLook(req.user.id, theme, accent);
  res.json({ ok: true });
};

const setReminders = async (req, res) => {
  await users.setEmailReminders(req.user.id, !!req.body.email);
  res.json({ ok: true });
};

const setPhoto = async (req, res) => {
  const photo = req.body.photo ?? null;
  if (photo !== null && (typeof photo !== 'string' || photo.length > 400000 || !PHOTO.test(photo))) throw invalid('Use a JPG, PNG or WebP photo.');
  await users.setAvatar(req.user.id, photo);
  res.json({ ok: true });
};

const photo = async (req, res) => {
  const m = String(await users.avatar(req.params.id) || '').match(PHOTO);
  if (!m) throw notFound('No photo.');
  res.set('Cache-Control', 'private, max-age=31536000').type(m[1]).send(Buffer.from(m[2], 'base64'));
};

const readNotification = async (req, res) => {
  await notifications.markRead(req.params.id, req.user.id);
  res.json({ ok: true });
};

const announce = async (req, res) => {
  const title = String(req.body.title || '').trim().slice(0, 150);
  const message = String(req.body.message || '').trim().slice(0, 1000);
  const audience = req.body.audience || '';

  required(title);
  if (!['', 'Student', 'Teacher'].includes(audience)) throw invalid('Choose who gets it.');

  res.json({ sent: await notifications.broadcast(title, message, audience) });
};

const pushKey = (req, res) => res.json({ key: push.key() });

const pushSubscribe = async (req, res) => {
  const sub = req.body.subscription || {};
  if (!/^https:\/\//.test(String(sub.endpoint || '')) || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) throw invalid('Could not turn on notifications. Please try again.');
  await push.subscribe(req.user.id, sub);
  res.json({ ok: true });
};

const pushUnsubscribe = async (req, res) => {
  await push.unsubscribe(req.user.id, String(req.body.endpoint || ''));
  res.json({ ok: true });
};

const runReminders = async (req, res) => {
  res.json({ sent: await deadlineReminders() });
};

module.exports = { create, setPassword, setRole, toggle, updateLook, setReminders, setPhoto, photo, readNotification, announce, runReminders, pushKey, pushSubscribe, pushUnsubscribe };
