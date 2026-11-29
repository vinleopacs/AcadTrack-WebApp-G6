const users = require('../models/users');
const { many } = require('../models/db');
const { invalid } = require('../utils/errors');

const consent = async (req, res) => {
  if (req.body.agree !== true) throw invalid('Please check the box to continue.');
  await users.setConsent(req.user.id);
  res.json({ ok: true });
};

const TABLES = {
  classes: ['SELECT c.CODE, c.GROUP_NO, c.NAME, e.INSERT_DATE AS ADDED FROM TBL_ENROLLMENT e JOIN MST_CLASS c ON c.CLASS_ID = e.CLASS_ID WHERE e.STUDENT_ID = $1 AND e.DEL_FLG = 0'],
  attendance: ['SELECT a.ATT_DATE, a.STATUS, c.NAME AS CLASS FROM TBL_ATTENDANCE a JOIN MST_CLASS c ON c.CLASS_ID = a.CLASS_ID WHERE a.STUDENT_ID = $1 AND a.DEL_FLG = 0 ORDER BY a.ATT_DATE'],
  deadlines: ['SELECT TITLE, NOTE, DUE_DATE, IS_DONE, INSERT_DATE FROM TBL_TASK WHERE STUDENT_ID = $1 AND DEL_FLG = 0 ORDER BY DUE_DATE'],
  assignments: ['SELECT a.TITLE, a.DUE_DATE, s.STATUS, s.COMPLETED_AT FROM TBL_STUDENT_ASSIGNMENT s JOIN TBL_ASSIGNMENT a ON a.ASSIGNMENT_ID = s.ASSIGNMENT_ID WHERE s.STUDENT_ID = $1 AND s.DEL_FLG = 0'],
  checkins: ['SELECT WEEK_START, MOOD, FOCUS, WORRY FROM TBL_CHECKIN WHERE STUDENT_ID = $1 ORDER BY WEEK_START'],
  notifications: ['SELECT TITLE, MESSAGE, NOTIF_TYPE, INSERT_DATE FROM TBL_NOTIFICATION WHERE USER_ID = $1 AND DEL_FLG = 0 ORDER BY INSERT_DATE'],
  activeDays: ['SELECT ACT_DATE FROM TBL_ACTIVITY WHERE USER_ID = $1 ORDER BY ACT_DATE'],
  classesTaught: ['SELECT CODE, GROUP_NO, NAME, INSERT_DATE FROM MST_CLASS WHERE TEACHER_ID = $1 AND DEL_FLG = 0']
};

const exportData = async (req, res) => {
  const me = req.user;
  const data = {
    exported: new Date().toISOString(),
    account: { name: me.name, email: me.email, role: me.role, emailReminders: !!me.emailReminders, privacyAccepted: me.consentAt }
  };
  for (const [key, [sql]] of Object.entries(TABLES)) data[key] = await many(sql, [me.id]);

  res.set('Content-Disposition', 'attachment; filename="acadtrack-my-data.json"').json(data);
};

module.exports = { consent, exportData };
