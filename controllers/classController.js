const crypto = require('crypto');
const classes = require('../models/classes');
const assignments = require('../models/assignments');
const users = require('../models/users');
const notifications = require('../models/notifications');
const attendance = require('../models/attendance');
const materials = require('../models/materials');
const { invalid, forbidden, notFound, required } = require('../utils/errors');
const { parseDays, today, nowMin } = require('../utils/time');

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const newJoinCode = async () => {
  let code;
  do {
    code = Array.from(crypto.randomBytes(6), b => CODE_CHARS[b % 32]).join('');
  } while (await classes.joinCodeTaken(code));
  return code;
};

const toMinutes = t => {
  const m = String(t || '').match(/^(\d{1,2}):(\d{2})$/);
  return m ? +m[1] * 60 + +m[2] : null;
};

const enrollStudent = async (studentId, classId) => {
  const c = await classes.byId(classId);
  const work = await assignments.forClasses([classId]);
  const mats = await materials.forClasses([classId]);

  await classes.enroll(studentId, classId);
  for (const a of work) await assignments.addSubmissions(a.id, [studentId]);

  if (c && c.teacherId) {
    const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
    await notifications.createMany([{
      userId: studentId,
      classId,
      title: `You were added to ${c.name}${c.group ? ` · Group ${c.group}` : ''}.`,
      message: mats.length || work.length ? `${plural(mats.length, 'material')} and ${plural(work.length, 'assignment')} are already posted. Open Classes to see them.` : 'Open Classes to see it.',
      type: 'CLASS'
    }]);
  }
};

const label = c => `${c.name}${c.group ? ` · Group ${c.group}` : ''}`;

const linkToProf = async (student, self) => {
  const prof = await classes.byCodeGroup(self.code, self.group, true);
  if (!prof || await classes.isEnrolled(student.id, prof.id) || await classes.hasRequest(prof.id, student.id)) return;

  if (await classes.isInvited(prof.id, student.email)) {
    await enrollStudent(student.id, prof.id);
    await classes.uninvite(prof.id, student.email);
    return;
  }

  await classes.request(prof.id, student.id);
  await notifications.create({
    userId: prof.teacherId, classId: prof.id, title: `${student.name} wants to join ${label(prof)}.`, message: 'They added this class from their study load. Open the class to approve or decline.', type: 'CLASS'
  });
};

const mergeSelfClass = async (c, teacher) => {
  const self = await classes.byCodeGroup(c.code, c.group, false);
  if (!self) return 0;

  let n = 0;
  for (const id of await classes.studentIds(self.id)) {
    if (await classes.isEnrolled(id, c.id) || await classes.hasRequest(c.id, id)) continue;
    await classes.request(c.id, id);
    await notifications.create({
      userId: id, classId: null, title: `Prof. ${teacher.name} created ${label(c)} on AcadTrack.`, message: 'You already had this class, so we asked to add you. You’ll get its materials once your professor approves.', type: 'CLASS'
    });
    n++;
  }
  return n;
};

const ownClass = async (req, id) => {
  const c = await classes.byId(id);
  if (!c) throw notFound('Class not found.');
  if (c.teacherId !== req.user.id) throw forbidden();
  return c;
};

const classInput = async (req, selfId = 0) => {
  const { code: raw, group, title, days: dayInput, start: startInput, end: endInput, room } = req.body;

  required(raw, group, dayInput, startInput, endInput);

  const parsed = parseDays(dayInput);
  const start = toMinutes(startInput);
  const end = toMinutes(endInput);

  if (!parsed) throw invalid('Days must be like M W, T Th, F or Sat.');
  if (start === null || end === null) throw invalid('Enter a valid start and end time.');
  if (end <= start) throw invalid('End time must be after start time.');

  const display = String(raw).trim().toUpperCase();
  const code = display.replace(/\s+/g, '');
  const groupNo = String(group).trim();
  const taken = await classes.byCodeGroup(code, groupNo, true);

  if (taken && taken.id !== selfId) throw invalid('That course and group already has a class.');

  const max = String(req.body.maxAbsences ?? '').trim();
  if (max && !/^\d{1,3}$/.test(max)) throw invalid('Max absences must be a whole number.');

  return {
    code,
    group: groupNo,
    name: title && String(title).trim() ? `${display} — ${String(title).trim()}` : display,
    days: parsed.days,
    dayText: parsed.dayText,
    start,
    end,
    room: String(room || '').trim().toUpperCase(),
    maxAbsences: max ? +max : null,
    color: Number.isInteger(+req.body.color) && +req.body.color >= 0 && +req.body.color < 8 ? +req.body.color : null
  };
};

const addStudents = async (c, text) => {
  const emails = [...new Set((String(text || '').match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) || []).map(e => e.toLowerCase()))];
  const result = { added: 0, already: 0, missing: [] };

  for (const email of emails) {
    const u = await users.findByEmail(email);

    if (!u) {
      await classes.invite(c.id, email);
      result.missing.push(email);
    } else if (u.role !== 'Student') {
      result.missing.push(email);
    } else if (await classes.isEnrolled(u.id, c.id)) {
      result.already++;
    } else {
      await enrollStudent(u.id, c.id);
      result.added++;
    }
  }

  return result;
};

const create = async (req, res) => {
  const fields = await classInput(req);
  if (fields.color === null) {
    const used = (await classes.forTeacher(req.user.id)).map(x => x.color);
    fields.color = [0, 1, 2, 3, 4, 5, 6, 7].find(i => !used.includes(i)) ?? used.length % 8;
  }
  const c = await classes.create({ ...fields, teacherId: req.user.id, joinCode: await newJoinCode(), faculty: req.user.name });
  const result = await addStudents(c, req.body.text);
  const fromStudents = await mergeSelfClass(c, req.user);

  res.status(201).json({ id: c.id, joinCode: c.joinCode, fromStudents, ...result });
};

const update = async (req, res) => {
  const c = await ownClass(req, req.params.id);
  await classes.edit(c.id, await classInput(req, c.id));
  res.json({ ok: true });
};

const remove = async (req, res) => {
  const c = await ownClass(req, req.params.id);
  await classes.softDelete(c.id);
  res.json({ ok: true });
};

const setTeacher = async (req, res) => {
  const c = await classes.byId(req.params.id);
  if (!c || !c.teacherId) throw notFound('Class not found.');

  const t = await users.findById(req.body.teacherId);
  if (!t || t.role !== 'Teacher' || !t.active) throw invalid('Choose an active teacher.');
  if (t.id === c.teacherId) return res.json({ ok: true });

  await classes.setTeacher(c.id, t.id, t.name);
  if (c.archived) return res.json({ ok: true });

  const label = `${c.name}${c.group ? ` · Group ${c.group}` : ''}`;
  await notifications.createMany([
    { userId: t.id, classId: c.id, title: `You now handle ${label}.`, message: 'Open Classes to see it.', type: 'CLASS' },
    ...(await classes.studentIds(c.id)).map(userId => ({
      userId, classId: c.id, title: `${label} has a new professor.`, message: `Prof. ${t.name} now handles this class.`, type: 'CLASS'
    }))
  ]);

  res.json({ ok: true });
};

const archive = async (req, res) => {
  const c = await classes.byId(req.params.id);
  if (!c || !c.teacherId) throw notFound('Class not found.');

  if (!req.body.archived && await classes.byCodeGroup(c.code, c.group, true)) {
    throw invalid('Another class with this course and group is active. Archive that one first.');
  }

  await classes.setArchived(c.id, req.body.archived ? 1 : 0);
  res.json({ ok: true });
};

const removeStudent = async (req, res) => {
  const c = await ownClass(req, req.params.id);
  await classes.unenroll(req.params.studentId, c.id);
  res.json({ ok: true });
};

const removeInvite = async (req, res) => {
  const c = await ownClass(req, req.params.id);
  await classes.uninvite(c.id, String(req.body.email || '').toLowerCase());
  res.json({ ok: true });
};

const join = async (req, res) => {
  const code = String(req.body.code || '').replace(/\s+/g, '').toUpperCase();

  required(code);

  const c = await classes.byJoinCode(code);

  if (!c) throw invalid('Class code not found. Ask your professor for the join code.');
  if (await classes.isEnrolled(req.user.id, c.id)) throw invalid('You are already enrolled in this class.');

  if (!c.teacherId || await classes.isInvited(c.id, req.user.email)) {
    await enrollStudent(req.user.id, c.id);
    await classes.uninvite(c.id, req.user.email);
    return res.json({ added: true });
  }

  if (await classes.hasRequest(c.id, req.user.id)) throw invalid('You already asked to join this class. Wait for your professor to approve it.');

  await classes.request(c.id, req.user.id);
  await notifications.create({
    userId: c.teacherId, classId: c.id, title: `${req.user.name} wants to join ${c.name}${c.group ? ` · Group ${c.group}` : ''}.`, message: 'Open the class to approve or decline.', type: 'CLASS'
  });
  res.json({ pending: true });
};

const answerRequest = approve => async (req, res) => {
  const c = await ownClass(req, req.params.id);
  const studentId = Number(req.params.studentId);

  if (!(await classes.hasRequest(c.id, studentId))) throw invalid('This request is no longer pending.');

  await classes.dropRequest(c.id, studentId);
  if (approve) {
    await enrollStudent(studentId, c.id);
  } else {
    await notifications.create({ userId: studentId, classId: null, title: `Your request to join ${c.name} was declined.`, message: 'Ask your professor if you think this is a mistake.', type: 'CLASS' });
  }
  res.json({ ok: true });
};

const approveAll = async (req, res) => {
  const c = await ownClass(req, req.params.id);
  const ids = (await classes.requests([c.id])).map(r => r[1]);

  for (const id of ids) {
    await classes.dropRequest(c.id, id);
    await enrollStudent(id, c.id);
  }
  res.json({ added: ids.length });
};

const roster = async (req, res) => {
  const c = await ownClass(req, req.params.id);
  const result = await addStudents(c, req.body.text);

  if (!result.added && !result.already && !result.missing.length) throw invalid('No emails found. Each student needs an email in the list.');

  res.json(result);
};

const addScheduleClass = async (student, { code, name, days, start, end, ...r }) => {
  const group = String(r.group || '').trim().slice(0, 10);
  let c = await classes.byCodeGroup(code, group, false);

  if (!c) {
    c = await classes.create({
      code, group, name, faculty: String(r.faculty || '').slice(0, 150),
      days, dayText: String(r.dayText || '').slice(0, 30), start, end, room: String(r.room || '').slice(0, 30)
    });
  } else {
    c = await classes.update(c.id, {
      ...c, days, dayText: String(r.dayText || '').slice(0, 30), start, end,
      room: String(r.room || '').slice(0, 30), faculty: String(r.faculty || c.faculty).slice(0, 150)
    });
  }

  await enrollStudent(student.id, c.id);
  await linkToProf(student, c);
  return c;
};

const addSelf = async (req, res) => {
  const { code: raw, group, days: dayInput, start: startInput, end: endInput, room, faculty } = req.body;

  required(raw, group, dayInput, startInput, endInput);

  const parsed = parseDays(dayInput);
  const start = toMinutes(startInput);
  const end = toMinutes(endInput);

  if (!parsed) throw invalid('Days must be like M W, T Th, F or Sat.');
  if (start === null || end === null) throw invalid('Enter a valid start and end time.');
  if (end <= start) throw invalid('End time must be after start time.');

  const name = String(raw).trim().toUpperCase().slice(0, 30);
  const c = await addScheduleClass(req.user, {
    code: name.replace(/\s+/g, ''), name, group, days: parsed.days, dayText: parsed.dayText, start, end,
    room: String(room || '').trim().toUpperCase(), faculty: String(faculty || '').trim()
  });

  res.status(201).json({ id: c.id, waiting: !!(await classes.byCodeGroup(c.code, c.group, true)) });
};

const removeSelf = async (req, res) => {
  const c = await classes.byId(req.params.id);
  if (!c || c.teacherId || c.isDemo || !(await classes.isEnrolled(req.user.id, c.id))) throw notFound('Class not found.');
  await classes.unenroll(req.user.id, c.id);
  res.json({ ok: true });
};

const studyLoad = async (req, res) => {
  const rows = Array.isArray(req.body.rows) ? req.body.rows.slice(0, 20) : [];

  if (!rows.length) throw invalid('No subjects found. Copy the whole study load table and paste it again.');

  const valid = rows.map(r => ({
    ...r,
    code: String(r.code || '').replace(/\s+/g, '').toUpperCase(),
    name: String(r.code || '').trim().toUpperCase(),
    days: Array.isArray(r.days) ? r.days.map(Number).filter(d => d >= 0 && d <= 6) : [],
    start: Number(r.start),
    end: Number(r.end)
  })).filter(r => r.code && r.days.length && r.start >= 0 && r.end > r.start && r.end < 1440);

  if (!valid.length) throw invalid('No subjects found. Copy the whole study load table and paste it again.');

  await classes.dropSchedule(req.user.id);

  for (const row of valid) await addScheduleClass(req.user, row);

  res.json({ ok: true });
};

const demoTimes = async (req, res) => {
  if (process.env.DEMO_MODE !== 'true') throw forbidden();

  const c = await classes.demo();
  const m = nowMin();
  const times = { now: [m, m + 60], soon: [m + 2, m + 62], day: [0, 1439] }[req.body.mode];

  if (!c || !times) throw invalid('Unknown demo mode.');

  const [start, end] = times.map(t => Math.max(0, Math.min(1439, t)));
  await classes.setTimes(c.id, start, end);
  await attendance.clearClassDay(c.id, today(), req.user.id);
  await notifications.clearClassDay(c.id, today(), req.user.id);

  res.json({ start, end });
};

const claimInvites = async user => {
  if (user.role !== 'Student') return;
  for (const id of await classes.invitesFor(user.email)) {
    if (!(await classes.isEnrolled(user.id, id))) await enrollStudent(user.id, id);
  }
  await classes.clearInvites(user.email);
};

module.exports = { create, update, remove, setTeacher, archive, approve: answerRequest(true), decline: answerRequest(false), approveAll, addSelf, removeSelf, removeStudent, removeInvite, join, roster, claimInvites, studyLoad, demoTimes, enrollStudent, ownClass };
