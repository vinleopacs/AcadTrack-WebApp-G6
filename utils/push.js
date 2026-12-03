const webpush = require('web-push');
const push = require('../models/push');

let publicKey = null;

const init = async () => {
  let keys = process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY
    ? { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY }
    : JSON.parse(await push.getSetting('vapid') || 'null');

  if (!keys) {
    keys = webpush.generateVAPIDKeys();
    await push.setSetting('vapid', JSON.stringify(keys));
  }

  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:acadtrack.app@gmail.com', keys.publicKey, keys.privateKey);
  publicKey = keys.publicKey;
};

const send = async (userId, title, body) => {
  if (!publicKey) return;

  for (const s of await push.forUser(userId)) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ title, body }),
        { TTL: 3600 }
      );
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) await push.remove(s.endpoint);
      else console.error('Push failed:', err.statusCode || err.message);
    }
  }
};

const notify = (userId, title, body) => send(userId, title, body).catch(err => console.error('Push failed:', err.message));

module.exports = { init, notify, key: () => publicKey };
