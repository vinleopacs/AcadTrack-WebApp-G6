const express = require('express');
const rateLimit = require('express-rate-limit');
const { wrap } = require('../utils/errors');
const { requireLogin, requireRole, jsonOnly } = require('../middleware/auth');
const auth = require('../controllers/authController');
const state = require('../controllers/stateController');
const classes = require('../controllers/classController');
const attendance = require('../controllers/attendanceController');
const assignments = require('../controllers/assignmentController');
const materials = require('../controllers/materialController');
const users = require('../controllers/userController');
const tasks = require('../controllers/taskController');
const analytics = require('../controllers/analyticsController');
const schoolSettings = require('../controllers/settingsController');
const checkins = require('../controllers/checkinController');
const privacy = require('../controllers/privacyController');
const { forbidden } = require('../utils/errors');

const router = express.Router();

const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: { error: 'Too many login attempts. Please wait 15 minutes and try again.' }
});

router.use(jsonOnly);

router.get('/config', wrap(auth.config));
router.post('/login', loginLimit, wrap(auth.adminLogin));
router.post('/auth/google', loginLimit, wrap(auth.googleLogin));
router.post('/password/forgot', loginLimit, wrap(auth.forgotPassword));
router.post('/password/reset', loginLimit, wrap(auth.resetPassword));
router.post('/logout', auth.logout);

router.post('/consent', requireLogin, wrap(privacy.consent));
router.get('/state', requireLogin, wrap(state.getState));

router.use((req, res, next) => (req.user && !req.user.consentAt ? next(forbidden('Please accept the privacy notice first.')) : next()));

router.get('/me/export', requireLogin, wrap(privacy.exportData));

router.post('/classes', requireRole('Teacher'), wrap(classes.create));
router.post('/classes/join', requireRole('Student'), wrap(classes.join));
router.post('/classes/self', requireRole('Student'), wrap(classes.addSelf));
router.delete('/classes/:id/self', requireRole('Student'), wrap(classes.removeSelf));
router.put('/classes/:id', requireRole('Teacher'), wrap(classes.update));
router.delete('/classes/:id', requireRole('Teacher'), wrap(classes.remove));
router.delete('/classes/:id/students/:studentId', requireRole('Teacher'), wrap(classes.removeStudent));
router.post('/classes/:id/invites/remove', requireRole('Teacher'), wrap(classes.removeInvite));
router.post('/classes/:id/requests/approve-all', requireRole('Teacher'), wrap(classes.approveAll));
router.post('/classes/:id/requests/:studentId/approve', requireRole('Teacher'), wrap(classes.approve));
router.post('/classes/:id/requests/:studentId/decline', requireRole('Teacher'), wrap(classes.decline));
router.post('/classes/:id/roster', requireRole('Teacher'), wrap(classes.roster));
router.post('/study-load', requireRole('Student'), wrap(classes.studyLoad));
router.post('/demo-class', requireRole('Student'), wrap(classes.demoTimes));

router.post('/attendance', requireRole('Student'), wrap(attendance.sign));

router.post('/assignments', requireRole('Teacher'), wrap(assignments.create));
router.put('/assignments/:id', requireRole('Teacher'), wrap(assignments.update));
router.delete('/assignments/:id', requireRole('Teacher'), wrap(assignments.remove));
router.post('/submissions/:id/complete', requireRole('Student'), wrap(assignments.complete));

router.post('/tasks', requireRole('Student'), wrap(tasks.create));
router.put('/tasks/:id', requireRole('Student'), wrap(tasks.update));
router.delete('/tasks/:id', requireRole('Student'), wrap(tasks.remove));
router.post('/tasks/:id/done', requireRole('Student'), wrap(tasks.toggle));

router.post('/checkins', requireRole('Student'), wrap(checkins.save));

router.post('/materials', requireRole('Teacher'), wrap(materials.create));
router.put('/materials/:id', requireRole('Teacher'), wrap(materials.update));
router.delete('/materials/:id', requireRole('Teacher'), wrap(materials.remove));
router.get('/materials/:id/file', requireLogin, wrap(materials.download));

router.put('/profile', requireLogin, wrap(users.updateLook));
router.put('/profile/reminders', requireLogin, wrap(users.setReminders));
router.put('/profile/photo', requireLogin, wrap(users.setPhoto));
router.get('/users/:id/avatar', requireLogin, wrap(users.photo));

router.get('/push/key', requireLogin, users.pushKey);
router.post('/push/subscribe', requireLogin, wrap(users.pushSubscribe));
router.post('/push/unsubscribe', requireLogin, wrap(users.pushUnsubscribe));

router.post('/notifications/:id/read', requireLogin, wrap(users.readNotification));

router.post('/users', requireRole('Admin'), wrap(users.create));
router.post('/users/:id/password', requireRole('Admin'), wrap(users.setPassword));
router.post('/classes/:id/archive', requireRole('Admin'), wrap(classes.archive));
router.post('/classes/:id/teacher', requireRole('Admin'), wrap(classes.setTeacher));
router.post('/users/:id/role', requireRole('Admin'), wrap(users.setRole));
router.post('/users/:id/toggle', requireRole('Admin'), wrap(users.toggle));
router.post('/announcements', requireRole('Admin'), wrap(users.announce));
router.get('/settings', requireRole('Admin'), wrap(schoolSettings.show));
router.put('/settings', requireRole('Admin'), wrap(schoolSettings.update));
router.get('/analytics', requireRole('Admin'), wrap(analytics.summary));
router.post('/reminders/run', requireRole('Admin'), wrap(users.runReminders));

module.exports = router;
