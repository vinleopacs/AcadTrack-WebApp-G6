const { one, many, query } = require('./db');

const touch = (userId, date) =>
  query('INSERT INTO TBL_ACTIVITY (USER_ID, ACT_DATE) VALUES ($1, $2) ON CONFLICT DO NOTHING', [userId, date]);

const daily = (from, to) => many(`
  SELECT d::date::text AS date,
    (SELECT COUNT(*) FROM TBL_ACTIVITY a JOIN MST_USERS u ON u.USER_ID = a.USER_ID JOIN MST_ROLES r ON r.ROLE_ID = u.ROLE_ID
      WHERE a.ACT_DATE = d::date AND r.ROLE_NAME <> 'Admin')::int AS active,
    (SELECT COUNT(*) FROM TBL_NOTIFICATION n WHERE n.NOTIF_TYPE IN ('REMINDER', 'ABSENCE') AND n.INSERT_DATE::date = d::date)::int AS reminders,
    (SELECT COUNT(*) FROM MST_CLASS c WHERE c.IS_DEMO = 0 AND c.INSERT_DATE::date = d::date)::int AS classes,
    (SELECT COUNT(*) FROM TBL_TASK t WHERE t.INSERT_DATE::date = d::date)::int AS tasks
  FROM generate_series($1::date, $2::date, interval '1 day') d ORDER BY d`, [from, to]);

const activeBetween = async (from, to) => +(await one(`
  SELECT COUNT(DISTINCT a.USER_ID) AS n FROM TBL_ACTIVITY a JOIN MST_USERS u ON u.USER_ID = a.USER_ID JOIN MST_ROLES r ON r.ROLE_ID = u.ROLE_ID
  WHERE a.ACT_DATE BETWEEN $1 AND $2 AND r.ROLE_NAME <> 'Admin'`, [from, to])).n;

const totals = () => one(`
  SELECT
    (SELECT COUNT(*) FROM MST_USERS u JOIN MST_ROLES r ON r.ROLE_ID = u.ROLE_ID WHERE u.DEL_FLG = 0 AND r.ROLE_NAME = 'Student')::int AS students,
    (SELECT COUNT(*) FROM MST_USERS u JOIN MST_ROLES r ON r.ROLE_ID = u.ROLE_ID WHERE u.DEL_FLG = 0 AND r.ROLE_NAME = 'Teacher')::int AS teachers,
    (SELECT COUNT(*) FROM MST_CLASS WHERE DEL_FLG = 0 AND IS_DEMO = 0 AND TEACHER_ID IS NOT NULL)::int AS prof_classes,
    (SELECT COUNT(*) FROM MST_CLASS WHERE DEL_FLG = 0 AND IS_DEMO = 0 AND TEACHER_ID IS NULL)::int AS student_classes,
    (SELECT COUNT(*) FROM TBL_NOTIFICATION WHERE NOTIF_TYPE IN ('REMINDER', 'ABSENCE'))::int AS reminders,
    (SELECT COUNT(*) FROM TBL_NOTIFICATION WHERE EMAILED = 1)::int AS emails,
    (SELECT COUNT(*) FROM TBL_TASK WHERE DEL_FLG = 0)::int AS tasks,
    (SELECT COUNT(*) FROM TBL_TASK WHERE DEL_FLG = 0 AND IS_DONE = 1)::int AS tasks_done`);

module.exports = { touch, daily, activeBetween, totals };
