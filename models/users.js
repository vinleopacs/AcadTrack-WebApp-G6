const { one, many, query } = require('./db');

const SELECT = `
  SELECT u.USER_ID, u.NAME, u.EMAIL, u.PASSWORD_HASH, u.GOOGLE_ID, u.IS_ACTIVE, r.ROLE_NAME,
    u.AVATAR IS NOT NULL AS HAS_AVATAR, u.AVATAR_DATE, u.THEME, u.ACCENT, u.EMAIL_REMINDERS, u.CONSENT_DATE
  FROM MST_USERS u JOIN MST_ROLES r ON r.ROLE_ID = u.ROLE_ID
  WHERE u.DEL_FLG = 0`;

const map = r => r && {
  id: r.user_id,
  name: r.name,
  email: r.email,
  role: r.role_name,
  active: r.is_active,
  passwordHash: r.password_hash,
  googleId: r.google_id,
  avatar: r.has_avatar ? `/api/users/${r.user_id}/avatar?v=${new Date(r.avatar_date).getTime()}` : null,
  theme: r.theme,
  accent: r.accent,
  emailReminders: r.email_reminders,
  consentAt: r.consent_date
};

const publicUser = u => u && { id: u.id, name: u.name, email: u.email, role: u.role, active: u.active, avatar: u.avatar };

const findById = async id => map(await one(`${SELECT} AND u.USER_ID = $1`, [id]));

const findByEmail = async email => map(await one(`${SELECT} AND u.EMAIL = $1`, [email.toLowerCase()]));

const findByGoogleId = async googleId => map(await one(`${SELECT} AND u.GOOGLE_ID = $1`, [googleId]));

const findByIds = async ids => (ids.length ? (await many(`${SELECT} AND u.USER_ID = ANY($1)`, [ids])).map(map) : []);

const list = async () => (await many(`${SELECT} ORDER BY r.ROLE_ID, u.NAME`)).map(map);

const create = async ({ name, email, role, passwordHash = null, googleId = null }) => map(await one(`
  INSERT INTO MST_USERS (ROLE_ID, NAME, EMAIL, PASSWORD_HASH, GOOGLE_ID)
  VALUES ((SELECT ROLE_ID FROM MST_ROLES WHERE ROLE_NAME = $1), $2, $3, $4, $5)
  RETURNING USER_ID, NAME, EMAIL, PASSWORD_HASH, GOOGLE_ID, IS_ACTIVE, $1::text AS ROLE_NAME`,
  [role, name, email.toLowerCase(), passwordHash, googleId]));

const linkGoogle = (id, googleId, name) =>
  query('UPDATE MST_USERS SET GOOGLE_ID = $2, NAME = COALESCE(NULLIF(NAME, \'\'), $3), UPDATE_DATE = now() WHERE USER_ID = $1', [id, googleId, name]);

const setPassword = (id, passwordHash) =>
  query('UPDATE MST_USERS SET PASSWORD_HASH = $2, RESET_HASH = NULL, RESET_EXPIRES = NULL, UPDATE_DATE = now() WHERE USER_ID = $1', [id, passwordHash]);

const setResetToken = (id, hash) =>
  query('UPDATE MST_USERS SET RESET_HASH = $2, RESET_EXPIRES = now() + interval \'30 minutes\' WHERE USER_ID = $1', [id, hash]);

const findByResetToken = async hash => map(await one(`${SELECT} AND u.RESET_HASH = $1 AND u.RESET_EXPIRES > now()`, [hash]));

const setRole = (id, role) =>
  query('UPDATE MST_USERS SET ROLE_ID = (SELECT ROLE_ID FROM MST_ROLES WHERE ROLE_NAME = $2), UPDATE_DATE = now() WHERE USER_ID = $1', [id, role]);

const toggle = id =>
  query('UPDATE MST_USERS SET IS_ACTIVE = 1 - IS_ACTIVE, UPDATE_DATE = now() WHERE USER_ID = $1', [id]);

const avatar = async id => (await one('SELECT AVATAR FROM MST_USERS WHERE USER_ID = $1 AND DEL_FLG = 0', [id]))?.avatar;

const setAvatar = (id, photo) =>
  query('UPDATE MST_USERS SET AVATAR = $2, AVATAR_DATE = now(), UPDATE_DATE = now() WHERE USER_ID = $1', [id, photo]);

const setLook = (id, theme, accent) =>
  query('UPDATE MST_USERS SET THEME = $2, ACCENT = $3, UPDATE_DATE = now() WHERE USER_ID = $1', [id, theme, accent]);

const setEmailReminders = (id, on) =>
  query('UPDATE MST_USERS SET EMAIL_REMINDERS = $2, UPDATE_DATE = now() WHERE USER_ID = $1', [id, on ? 1 : 0]);

const setConsent = id => query('UPDATE MST_USERS SET CONSENT_DATE = now(), UPDATE_DATE = now() WHERE USER_ID = $1', [id]);

const countAdmins = async () => +(await one(`
  SELECT COUNT(*) AS n FROM MST_USERS u JOIN MST_ROLES r ON r.ROLE_ID = u.ROLE_ID
  WHERE u.DEL_FLG = 0 AND r.ROLE_NAME = 'Admin'`)).n;

module.exports = { findById, findByEmail, findByGoogleId, findByIds, list, create, linkGoogle, setPassword, setResetToken, findByResetToken, setRole, toggle, avatar, setAvatar, setLook, setEmailReminders, setConsent, countAdmins, publicUser };
