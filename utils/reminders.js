const classes = require('../models/classes');
const assignments = require('../models/assignments');
const notifications = require('../models/notifications');
const tasks = require('../models/tasks');
const users = require('../models/users');
const { sendMail, reminderEmail } = require('./mail');
const { today, addDays, nowMin, weekday, fmtMin } = require('./time');

const appUrl = () => process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`;

const dueIn = due => {
  const days = Math.round((new Date(due + 'T00:00') - new Date(today() + 'T00:00')) / 864e5);
  if (days === 0) return 'today';
  return days === 1 ? 'tomorrow' : `in ${days} days`;
};

const classReminders = async studentId => {
  const mins = nowMin();
  const date = today();
  const soon = (await classes.forStudent(studentId))
    .filter(c => !c.teacherId && c.days && c.days.includes(weekday()) && mins >= c.start - 15 && mins < c.start);

  for (const c of soon) {
    if (await notifications.exists(studentId, 'CLASS', { classId: c.id, date })) continue;

    await notifications.create({
      userId: studentId,
      classId: c.id,
      date,
      title: `${c.name} starts at ${fmtMin(c.start)}.`,
      message: `${c.room ? 'Room ' + c.room + '. ' : ''}Sign your attendance once class starts.`,
      type: 'CLASS'
    });
  }
};

const deadlineReminders = async (studentId = null) => {
  const from = today();
  const to = addDays(2);
  const due = [
    ...(await assignments.pendingDueBetween(from, to)).map(r => ({ ...r, key: { assignmentId: r.assignment_id } })),
    ...(await tasks.pendingDueBetween(from, to)).map(r => ({ ...r, key: { taskId: r.task_id } }))
  ].filter(r => !studentId || r.student_id === studentId);
  const digest = new Map();

  for (const r of due) {
    if (await notifications.exists(r.student_id, 'REMINDER', r.key)) continue;
    const c = r.class_id && await classes.byId(r.class_id);
    const item = { ...r.key, userId: r.student_id, title: `${r.title} is due ${dueIn(r.due_date)}.`, message: c ? c.name : 'Your own deadline', type: 'REMINDER' };
    if (!digest.has(r.student_id)) digest.set(r.student_id, []);
    digest.get(r.student_id).push(item);
  }

  for (const [userId, items] of digest) {
    const u = !studentId && await users.findById(userId);
    let emailed = false;

    if (u && u.active && u.emailReminders) {
      try {
        await sendMail(u.email, items.length === 1 ? items[0].title : `${items.length} deadlines coming up`, reminderEmail(u.name, items, appUrl()));
        emailed = true;
      } catch (err) {
        console.error('Reminder email failed:', err.message);
      }
    }

    await notifications.createMany(items.map(n => ({ ...n, emailed })));
  }

  return [...digest.values()].reduce((n, items) => n + items.length, 0);
};

module.exports = { classReminders, deadlineReminders };
