const announcements = require('../models/announcements');
const classes = require('../models/classes');
const notifications = require('../models/notifications');
const { notFound, required } = require('../utils/errors');
const { ownClass } = require('./classController');

const create = async (req, res) => {
  const c = await ownClass(req, req.params.id);
  const title = String(req.body.title || '').trim().slice(0, 150);
  const message = String(req.body.message || '').trim().slice(0, 1000);

  required(title);

  await announcements.create({ classId: c.id, createdBy: req.user.id, title, message });

  const students = await classes.studentIds(c.id);
  await notifications.createMany(students.map(userId => ({
    userId, classId: c.id, title: `${c.name.split(' — ')[0]}: ${title}`, message: message || 'Open Classes to see it.', type: 'ANNOUNCE'
  })));

  res.status(201).json({ sent: students.length });
};

const remove = async (req, res) => {
  const a = await announcements.byId(req.params.id);
  if (!a) throw notFound('Announcement not found.');
  await ownClass(req, a.classId);
  await announcements.softDelete(a.id);
  res.json({ ok: true });
};

module.exports = { create, remove };
