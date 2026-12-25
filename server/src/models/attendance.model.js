import { db } from '../../config/db.js';

const SELECT_FIELDS = `id, work_date AS workDate,
  DATE_FORMAT(check_in, '%Y-%m-%d %H:%i:%s') AS checkIn,
  DATE_FORMAT(check_out, '%Y-%m-%d %H:%i:%s') AS checkOut,
  TIMESTAMPDIFF(MINUTE, check_in, check_out) AS workedMinutes,
  status`;

export async function findToday(employeeId, date) {
  const [rows] = await db.execute(
    `SELECT ${SELECT_FIELDS} FROM attendance WHERE employee_id = ? AND work_date = ?`,
    [employeeId, date]
  );
  return rows[0] ?? null;
}

export async function insertCheckIn(a) {
  await db.execute(
    `INSERT INTO attendance (employee_id, work_date, check_in, status, check_in_lat,
       check_in_lng, check_in_distance_m, check_in_face_distance, is_mock, liveness_passed)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      a.employeeId, a.date, a.stamp, a.status, a.latitude, a.longitude,
      a.distance, a.faceDistance, a.isMock ? 1 : 0, a.livenessPassed ? 1 : 0,
    ]
  );
}

export async function updateCheckOut(id, a) {
  await db.execute(
    `UPDATE attendance SET check_out = ?, check_out_lat = ?, check_out_lng = ?,
       check_out_distance_m = ?, check_out_face_distance = ?
     WHERE id = ?`,
    [a.stamp, a.latitude, a.longitude, a.distance, a.faceDistance, id]
  );
}