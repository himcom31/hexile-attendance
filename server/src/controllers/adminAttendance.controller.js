import * as AdminAttendance from '../models/adminAttendance.model.js';
import { istNow } from '../utils/time.js';

export async function list(req, res) {
  const date = req.query.date || istNow().date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ message: 'Date must be in YYYY-MM-DD format' });
  }
  const department = typeof req.query.department === 'string' ? req.query.department.trim() : '';

  const [records, totalActive] = await Promise.all([
    AdminAttendance.findByDate(date, department),
    AdminAttendance.countActive(department),
  ]);

  res.json({
    date,
    summary: {
      totalActive,
      present: records.filter((r) => r.status === 'present').length,
      late: records.filter((r) => r.status === 'late').length,
      absent: Math.max(totalActive - records.length, 0),
    },
    records,
  });
}

export async function audit(req, res) {
  res.json(await AdminAttendance.findAudit(req.params.id));
}