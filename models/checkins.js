const { many, query } = require('./db');

const map = r => ({ id: r.checkin_id, week: r.week_start, mood: r.mood, focus: r.focus, worry: r.worry });

const forStudent = async id =>
  (await many('SELECT * FROM TBL_CHECKIN WHERE STUDENT_ID = $1 ORDER BY WEEK_START DESC LIMIT 12', [id])).map(map);

const save = (studentId, week, c) => query(`
  INSERT INTO TBL_CHECKIN (STUDENT_ID, WEEK_START, MOOD, FOCUS, WORRY) VALUES ($1, $2, $3, $4, $5)
  ON CONFLICT (STUDENT_ID, WEEK_START) DO UPDATE SET MOOD = $3, FOCUS = $4, WORRY = $5, UPDATE_DATE = now()`,
  [studentId, week, c.mood, c.focus, c.worry]);

const missing = week => many(`
  SELECT u.USER_ID FROM MST_USERS u JOIN MST_ROLES r ON r.ROLE_ID = u.ROLE_ID
  WHERE u.DEL_FLG = 0 AND u.IS_ACTIVE = 1 AND r.ROLE_NAME = 'Student'
  AND NOT EXISTS (SELECT 1 FROM TBL_CHECKIN c WHERE c.STUDENT_ID = u.USER_ID AND c.WEEK_START = $1)
  AND NOT EXISTS (SELECT 1 FROM TBL_NOTIFICATION n WHERE n.USER_ID = u.USER_ID AND n.NOTIF_TYPE = 'CHECKIN' AND n.NOTIF_DATE = $1)`, [week]);

module.exports = { forStudent, save, missing };
