const settings = require('../models/settings');
const { invalid, required } = require('../utils/errors');

const show = async (req, res) => res.json(await settings.get());

const update = async (req, res) => {
  const schoolName = String(req.body.schoolName || '').trim().slice(0, 150);
  const domain = String(req.body.domain || '').trim().toLowerCase().replace(/^@/, '');
  const studentPattern = String(req.body.studentPattern || '').trim().slice(0, 200);
  const absencePercent = Number(req.body.absencePercent);
  const termWeeks = Number(req.body.termWeeks);

  required(schoolName, domain, studentPattern);
  if (!/^[a-z\d-]+(\.[a-z\d-]+)+$/.test(domain)) throw invalid('Enter a domain like usc.edu.ph.');
  try {
    new RegExp(studentPattern);
  } catch {
    throw invalid('The student email rule is not a valid pattern.');
  }
  if (!(absencePercent > 0 && absencePercent <= 100)) throw invalid('Absence limit must be between 1 and 100 percent.');
  if (!(Number.isInteger(termWeeks) && termWeeks > 0 && termWeeks <= 52)) throw invalid('Weeks per term must be a whole number up to 52.');

  res.json(await settings.save({ schoolName, domain, studentPattern, absencePercent, termWeeks }));
};

module.exports = { show, update };
