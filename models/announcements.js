const { one, many, query } = require('./db');

const map = r => r && {
  id: r.announcement_id,
  classId: r.class_id,
  createdBy: r.created_by,
  title: r.title,
  message: r.message,
  at: new Date(r.insert_date).toISOString()
};

const forClasses = async ids => (ids.length
  ? (await many('SELECT * FROM TBL_ANNOUNCEMENT WHERE CLASS_ID = ANY($1) AND DEL_FLG = 0 ORDER BY INSERT_DATE DESC', [ids])).map(map)
  : []);

const byId = async id => map(await one('SELECT * FROM TBL_ANNOUNCEMENT WHERE ANNOUNCEMENT_ID = $1 AND DEL_FLG = 0', [id]));

const create = async a => map(await one(
  'INSERT INTO TBL_ANNOUNCEMENT (CLASS_ID, CREATED_BY, TITLE, MESSAGE) VALUES ($1, $2, $3, $4) RETURNING *',
  [a.classId, a.createdBy, a.title, a.message]));

const softDelete = id =>
  query('UPDATE TBL_ANNOUNCEMENT SET DEL_FLG = 1, DELETE_DATE = now() WHERE ANNOUNCEMENT_ID = $1', [id]);

module.exports = { forClasses, byId, create, softDelete };
