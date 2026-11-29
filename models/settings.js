const { many, query } = require('./db');

const DEFAULTS = {
  schoolName: process.env.SCHOOL_NAME || 'University of San Carlos',
  domain: (process.env.ALLOWED_DOMAIN || 'usc.edu.ph').toLowerCase(),
  studentPattern: '^\\d+$',
  absencePercent: Number(process.env.ABSENCE_LIMIT_PERCENT) || 20,
  termWeeks: Number(process.env.TERM_WEEKS) || 18
};

let cache = null;

const get = async () => {
  if (!cache) {
    cache = { ...DEFAULTS };
    for (const r of await many('SELECT SETTING_KEY, SETTING_VALUE FROM MST_SETTING')) {
      if (r.setting_key in DEFAULTS) cache[r.setting_key] = typeof DEFAULTS[r.setting_key] === 'number' ? Number(r.setting_value) : r.setting_value;
    }
  }
  return cache;
};

const save = async values => {
  for (const [key, value] of Object.entries(values)) {
    await query(`
      INSERT INTO MST_SETTING (SETTING_KEY, SETTING_VALUE) VALUES ($1, $2)
      ON CONFLICT (SETTING_KEY) DO UPDATE SET SETTING_VALUE = $2, UPDATE_DATE = now()`, [key, String(value)]);
  }
  cache = null;
  return get();
};

const roleFor = (email, s) => (new RegExp(s.studentPattern, 'i').test(email.split('@')[0]) ? 'Student' : 'Teacher');

module.exports = { get, save, roleFor };
