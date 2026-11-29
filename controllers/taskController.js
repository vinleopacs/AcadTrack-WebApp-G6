const tasks = require('../models/tasks');
const classes = require('../models/classes');
const { invalid, notFound, required } = require('../utils/errors');

const readForm = async req => {
  const form = {
    title: String(req.body.title || '').trim().slice(0, 150),
    note: String(req.body.note || '').trim().slice(0, 1000),
    due: String(req.body.due || ''),
    classId: Number(req.body.classId) || null
  };

  required(form.title, form.due);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.due)) throw invalid('Enter a valid due date.');
  if (form.classId && !(await classes.isEnrolled(req.user.id, form.classId))) throw invalid('Choose one of your classes.');
  return form;
};

const ownTask = async (req, id) => {
  const t = await tasks.byId(id);
  if (!t || t.studentId !== req.user.id) throw notFound('Deadline not found.');
  return t;
};

const create = async (req, res) => {
  const t = await tasks.create({ ...(await readForm(req)), studentId: req.user.id });
  res.status(201).json({ id: t.id });
};

const update = async (req, res) => {
  const t = await ownTask(req, req.params.id);
  await tasks.update(t.id, await readForm(req));
  res.json({ ok: true });
};

const toggle = async (req, res) => {
  const t = await ownTask(req, req.params.id);
  await tasks.setDone(t.id, !t.done);
  res.json({ done: !t.done });
};

const remove = async (req, res) => {
  const t = await ownTask(req, req.params.id);
  await tasks.softDelete(t.id);
  res.json({ ok: true });
};

module.exports = { create, update, toggle, remove };
