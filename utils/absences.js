const classes = require('../models/classes');
const attendance = require('../models/attendance');
const notifications = require('../models/notifications');

const PERCENT = Number(process.env.ABSENCE_LIMIT_PERCENT) || 20;
const WEEKS = Number(process.env.TERM_WEEKS) || 18;

const limitFor = async c => {
  const prof = c.teacherId ? c : await classes.byCodeGroup(c.code, c.group, true);
  if (prof && prof.maxAbsences != null) return prof.maxAbsences;
  return c.days && c.days.length ? Math.floor(c.days.length * WEEKS * PERCENT / 100) : null;
};

const warn = async (studentId, c) => {
  const limit = await limitFor(c);
  if (limit === null) return;

  const used = await attendance.countAbsent(studentId, c.id);
  const left = limit - used;
  if (left > 2) return;

  const name = c.name.split(' — ')[0];
  const title = left > 0
    ? `You have ${left} absence${left === 1 ? '' : 's'} left in ${name} before you're dropped.`
    : left === 0
      ? `You've used all ${limit} allowed absences in ${name}. One more and you may be dropped.`
      : `You're over the absence limit in ${name}. Talk to your professor as soon as you can.`;

  await notifications.create({ userId: studentId, classId: c.id, title, message: `${used} of ${limit} absences used.`, type: 'ABSENCE' });
};

module.exports = { limitFor, warn };
