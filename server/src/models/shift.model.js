import { db } from '../../config/db.js';

export async function getShift() {
  const [rows] = await db.execute(
    `SELECT TIME_FORMAT(check_in_time, '%H:%i') AS checkInTime,
            TIME_FORMAT(check_out_time, '%H:%i') AS checkOutTime,
            grace_minutes AS graceMinutes,
            weekly_off_days AS weeklyOffDays
     FROM shift_settings WHERE id = 1`
  );
  const row = rows[0];
  if (!row) return null;
  return {
    ...row,
    weeklyOffDays: row.weeklyOffDays === '' ? [] : row.weeklyOffDays.split(',').map(Number),
  };
}

export async function saveShift(checkInTime, checkOutTime, graceMinutes, weeklyOffDays) {
  const offs = weeklyOffDays.join(',');
  await db.execute(
    `INSERT INTO shift_settings (id, check_in_time, check_out_time, grace_minutes, weekly_off_days)
     VALUES (1, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE check_in_time = ?, check_out_time = ?, grace_minutes = ?, weekly_off_days = ?`,
    [checkInTime, checkOutTime, graceMinutes, offs, checkInTime, checkOutTime, graceMinutes, offs]
  );
}