const webpush = require('web-push');
const { one, many, query } = require('../models/db');

let publicKey = '';

const init = async () => {
  let keys = process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY
    ? { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY }
    : JSON.parse((await one("SELECT SETTING_VALUE FROM MST_SETTING WHERE SETTING_KEY = 'vapidKeys'"))?.setting_value || 'null');

  if (!keys) {
    keys = webpush.generateVAPIDKeys();
    await query("INSERT INTO MST_SETTING (SETTING_KEY, SETTING_VALUE) VALUES ('vapidKeys', $1) ON CONFLICT DO NOTHING", [JSON.stringify(keys)]);
  }

  webpush.setVapidDetails(process.env.VAPID_SUBJECT || `mailto:${process.env.MAIL_FROM || 'admin@example.com'}`, keys.publicKey, keys.privateKey);
  publicKey = keys.publicKey;
};

const key = () => publicKey;

const subscribe = (userId, sub) => query(`
  INSERT INTO TBL_PUSH_SUB (ENDPOINT, USER_ID, P256DH, AUTH) VALUES ($1, $2, $3, $4)
  ON CONFLICT (ENDPOINT) DO UPDATE SET USER_ID = $2, P256DH = $3, AUTH = $4`,
  [sub.endpoint, userId, sub.keys.p256dh, sub.keys.auth]);

const unsubscribe = (userId, endpoint) =>
  query('DELETE FROM TBL_PUSH_SUB WHERE ENDPOINT = $1 AND USER_ID = $2', [endpoint, userId]);

const send = async (userIds, payload) => {
  if (!publicKey || !userIds.length) return;
  const subs = await many('SELECT * FROM TBL_PUSH_SUB WHERE USER_ID = ANY($1)', [userIds]);

  await Promise.all(subs.map(s => webpush
    .sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 86400 })
    .catch(err => (err.statusCode === 404 || err.statusCode === 410
      ? query('DELETE FROM TBL_PUSH_SUB WHERE ENDPOINT = $1', [s.endpoint])
      : console.error('Push failed:', err.statusCode || err.message)))));
};

const notify = (userIds, n) => {
  send(userIds, { title: n.title, body: n.message || '', url: '/#notifications' }).catch(err => console.error('Push failed:', err.message));
};

module.exports = { init, key, subscribe, unsubscribe, notify };
