import * as Report from '../models/report.model.js';
import { getShift } from '../models/shift.model.js';
import * as Holiday from '../models/holiday.model.js';
import * as Employee from '../models/employee.model.js';
import { weekdayOf } from '../utils/dayType.js';
import { istNow } from '../utils/time.js';

const MONTH_PATTERN = /^\d{4}-\d{2}$/;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pad = (n) => String(n).padStart(2, '0');

// Status code: P, L, LV, H, W, A, '' (future ya joining se pehle)
export async function myMonth(req, res) {
  const month = req.query.month || istNow().date.slice(0, 7);
  if (!MONTH_PATTERN.test(month)) {
    return res.status(400).json({ message: 'Month must be in YYYY-MM format' });
  }

  const [year, mon] = month.split('-').map(Number);
  if (mon < 1 || mon > 12) return res.status(400).json({ message: 'Invalid month' });

  const employee = await Employee.findById(req.employee.id);
  if (!employee || employee.status !== 'active') {
    return res.status(403).json({ message: 'Your account is inactive' });
  }

  const lastDay = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  const from = `${month}-01`;
  const to = `${month}-${pad(lastDay)}`;
  const today = istNow().date;

  const [attendance, holidays, leaves, shift] = await Promise.all([
    Report.attendanceBetween(from, to),
    Report.holidaysBetween(from, to),
    Report.approvedLeavesBetween(from, to),
    getShift(),
  ]);
  const weeklyOffDays = shift?.weeklyOffDays ?? [0];

  const attendanceMap = new Map(
    attendance.filter((a) => a.employeeId === employee.id).map((a) => [a.workDate, a])
  );
  const holidaySet = new Set(holidays.map((h) => h.date));

  const leaveSet = new Set();
  for (const l of leaves.filter((x) => x.employeeId === employee.id)) {
    for (let d = 1; d <= lastDay; d++) {
      const key = `${month}-${pad(d)}`;
      if (key >= l.fromDate && key <= l.toDate) leaveSet.add(key);
    }
  }

  let present = 0;
  let late = 0;
  let leave = 0;
  let absent = 0;
  let workedMinutes = 0;

  const days = [];
  for (let d = 1; d <= lastDay; d++) {
    const key = `${month}-${pad(d)}`;
    const weekday = weekdayOf(key);
    const day = { date: key, weekday: WEEKDAYS[weekday], status: '', checkIn: null, checkOut: null, workedMinutes: null };

    if (key > today || (employee.joiningDate && key < employee.joiningDate)) {
      days.push(day);
      continue;
    }

    const att = attendanceMap.get(key);
    if (att) {
      if (att.workedMinutes) workedMinutes += Number(att.workedMinutes);
      day.checkIn = att.checkIn ?? null;
      day.checkOut = att.checkOut ?? null;
      day.workedMinutes = att.workedMinutes ?? null;
      day.status = att.status === 'late' ? 'L' : 'P';
      if (att.status === 'late') late++;
      else present++;
    } else if (leaveSet.has(key)) {
      day.status = 'LV';
      leave++;
    } else if (holidaySet.has(key)) {
      day.status = 'H';
    } else if (weeklyOffDays.includes(weekday)) {
      day.status = 'W';
    } else {
      day.status = 'A';
      absent++;
    }
    days.push(day);
  }

  res.json({
    month,
    summary: {
      present,
      late,
      leave,
      absent,
      workedHours: (workedMinutes / 60).toFixed(1),
    },
    days,
  });
}