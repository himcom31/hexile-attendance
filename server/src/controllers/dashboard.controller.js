import * as AdminAttendance from '../models/adminAttendance.model.js';
import * as Leave from '../models/leave.model.js';
import * as Holiday from '../models/holiday.model.js';
import * as Pending from '../models/pending.model.js';
import { getShift } from '../models/shift.model.js';
import { weekdayOf } from '../utils/dayType.js';
import { istNow } from '../utils/time.js';

export async function summary(req, res) {
  const date = istNow().date;
  const shift = await getShift();
  const weeklyOffDays = shift?.weeklyOffDays ?? [0];

  const [records, totalActive, onLeave, absentCount, isHoliday] = await Promise.all([
    AdminAttendance.findByDate(date, ''),
    AdminAttendance.countActive(''),
    Leave.countOnLeave(date),
    AdminAttendance.countAbsent(date),
    Holiday.isHoliday(date),
  ]);

  // Holiday ya weekly off par absent koi nahi hota
  const offDay = isHoliday || weeklyOffDays.includes(weekdayOf(date));

  const present = records.filter((r) => r.status === 'present').length;
  const late = records.filter((r) => r.status === 'late').length;

  const recent = [...records]
    .sort((a, b) => (a.checkIn < b.checkIn ? 1 : -1))
    .slice(0, 5);

  res.json({
    date,
    offDay,
    totalActive,
    present,
    late,
    onLeave,
    absent: offDay ? 0 : absentCount,
    recent,
  });
}

export async function pending(req, res) {
  res.json(await Pending.countPending());
}