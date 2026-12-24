import * as Report from '../models/report.model.js';
import { getShift } from '../models/shift.model.js';
import { weekdayOf } from '../utils/dayType.js';
import { istNow } from '../utils/time.js';

const MONTH_PATTERN = /^\d{4}-\d{2}$/;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pad = (n) => String(n).padStart(2, '0');

// Status code: P, L, LV (leave), H (holiday), W (weekly off), A (absent), '' (future ya joining se pehle)
export async function monthly(req, res) {
  const month = req.query.month || istNow().date.slice(0, 7);
  if (!MONTH_PATTERN.test(month)) {
    return res.status(400).json({ message: 'Month must be in YYYY-MM format' });
  }

  const [year, mon] = month.split('-').map(Number);
  if (mon < 1 || mon > 12) return res.status(400).json({ message: 'Invalid month' });

  const department = typeof req.query.department === 'string' ? req.query.department.trim() : '';
  const lastDay = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  const from = `${month}-01`;
  const to = `${month}-${pad(lastDay)}`;
  const today = istNow().date;

  const [employees, attendance, holidays, leaves, shift] = await Promise.all([
    Report.activeEmployees(department),
    Report.attendanceBetween(from, to),
    Report.holidaysBetween(from, to),
    Report.approvedLeavesBetween(from, to),
    getShift(),
  ]);
  const weeklyOffDays = shift?.weeklyOffDays ?? [0];

  const attendanceMap = new Map(attendance.map((a) => [`${a.employeeId}|${a.workDate}`, a]));
  const holidaySet = new Set(holidays.map((h) => h.date));

  const leaveSet = new Set();
  for (const l of leaves) {
    for (let d = 1; d <= lastDay; d++) {
      const key = `${month}-${pad(d)}`;
      if (key >= l.fromDate && key <= l.toDate) leaveSet.add(`${l.employeeId}|${key}`);
    }
  }

  const days = [];
  for (let d = 1; d <= lastDay; d++) {
    const key = `${month}-${pad(d)}`;
    const weekday = weekdayOf(key);
    days.push({ day: d, key, weekday: WEEKDAYS[weekday], isOff: weeklyOffDays.includes(weekday) });
  }

  const rows = employees.map((emp) => {
    let present = 0;
    let late = 0;
    let leave = 0;
    let absent = 0;
    let workedMinutes = 0;

    const cells = days.map((day) => {
      if (day.key > today) return '';
      // Joining se pehle ke din absent nahi ginte
      if (emp.joiningDate && day.key < emp.joiningDate) return '';

      const att = attendanceMap.get(`${emp.id}|${day.key}`);
      if (att) {
        if (att.workedMinutes) workedMinutes += Number(att.workedMinutes);
        if (att.status === 'late') {
          late++;
          return 'L';
        }
        present++;
        return 'P';
      }
      if (leaveSet.has(`${emp.id}|${day.key}`)) {
        leave++;
        return 'LV';
      }
      if (holidaySet.has(day.key)) return 'H';
      if (day.isOff) return 'W';
      absent++;
      return 'A';
    });

    return {
      employeeCode: emp.employeeCode,
      name: emp.name,
      department: emp.department,
      cells,
      present,
      late,
      leave,
      absent,
      workedHours: (workedMinutes / 60).toFixed(1),
    };
  });

  res.json({
    month,
    department,
    days: days.map(({ day, weekday }) => ({ day, weekday })),
    rows,
  });
}