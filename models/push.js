const { one, many, query } = require('./db');

const getSetting = async key => {
  const r = await one('SELECT SETTING_VALUE FROM MST_SETTING WHERE SETTING_KEY = $1', [key]);
  return r ? r.setting_value : null;
};

const setSetting = (key, value) => query(`
  INSERT INTO MST_SETTING (SETTING_KEY, SETTING_VALUE) VALUES ($1, $2)
  ON CONFLICT (SETTING_KEY) DO UPDATE SET SETTING_VALUE = EXCLUDED.SETTING_VALUE`, [key, value]);

const forUser = userId => many('SELECT * FROM TBL_PUSH_SUB WHERE USER_ID = $1', [userId]);

const save = (userId, s) => query(`
  INSERT INTO TBL_PUSH_SUB (ENDPOINT, USER_ID, P256DH, AUTH) VALUES ($1, $2, $3, $4)
  ON CONFLICT (ENDPOINT) DO UPDATE SET USER_ID = EXCLUDED.USER_ID, P256DH = EXCLUDED.P256DH, AUTH = EXCLUDED.AUTH`,
  [s.endpoint, userId, s.keys.p256dh, s.keys.auth]);

const remove = endpoint => query('DELETE FROM TBL_PUSH_SUB WHERE ENDPOINT = $1', [endpoint]);

module.exports = { getSetting, setSetting, forUser, save, remove };
