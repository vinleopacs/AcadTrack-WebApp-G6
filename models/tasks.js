const { one, many, query } = require('./db');

const map = r => r && {
  id: r.task_id,
  studentId: r.student_id,
  classId: r.class_id,
  title: r.title,
  note: r.note,
  due: r.due_date,
  done: r.is_done
};

const byId = async id => map(await one('SELECT * FROM TBL_TASK WHERE TASK_ID = $1 AND DEL_FLG = 0', [id]));

const forStudent = async id =>
  (await many('SELECT * FROM TBL_TASK WHERE STUDENT_ID = $1 AND DEL_FLG = 0 ORDER BY DUE_DATE', [id])).map(map);

const create = async t => map(await one(`
  INSERT INTO TBL_TASK (STUDENT_ID, CLASS_ID, TITLE, NOTE, DUE_DATE) VALUES ($1, $2, $3, $4, $5) RETURNING *`,
  [t.studentId, t.classId || null, t.title, t.note, t.due]));

const update = (id, t) => query(`
  UPDATE TBL_TASK SET CLASS_ID = $2, TITLE = $3, NOTE = $4, DUE_DATE = $5, UPDATE_DATE = now() WHERE TASK_ID = $1`,
  [id, t.classId || null, t.title, t.note, t.due]);

const setDone = (id, done) => query(`
  UPDATE TBL_TASK SET IS_DONE = $2::smallint, DONE_AT = CASE WHEN $2::smallint = 1 THEN now() END, UPDATE_DATE = now() WHERE TASK_ID = $1`,
  [id, done ? 1 : 0]);

const softDelete = id => query('UPDATE TBL_TASK SET DEL_FLG = 1, UPDATE_DATE = now() WHERE TASK_ID = $1', [id]);

const pendingDueBetween = (from, to) => many(`
  SELECT t.TASK_ID, t.STUDENT_ID, t.TITLE, t.DUE_DATE, t.CLASS_ID FROM TBL_TASK t
  WHERE t.IS_DONE = 0 AND t.DEL_FLG = 0 AND t.DUE_DATE BETWEEN $1 AND $2`, [from, to]);

module.exports = { byId, forStudent, create, update, setDone, softDelete, pendingDueBetween };
