const analytics = require('../models/analytics');
const { today, addDays } = require('../utils/time');

const summary = async (req, res) => {
  const days = Math.min(90, Math.max(7, Number(req.query.days) || 30));
  const t = await analytics.totals();

  res.json({
    days,
    totals: {
      students: t.students,
      teachers: t.teachers,
      dau: await analytics.activeBetween(today(), today()),
      wau: await analytics.activeBetween(addDays(-6), today()),
      mau: await analytics.activeBetween(addDays(-29), today()),
      profClasses: t.prof_classes,
      studentClasses: t.student_classes,
      reminders: t.reminders,
      emails: t.emails,
      tasks: t.tasks,
      tasksDone: t.tasks_done
    },
    daily: await analytics.daily(addDays(1 - days), today())
  });
};

module.exports = { summary };
