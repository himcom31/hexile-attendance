import { db } from '../../config/db.js';

// ---------- Employee / list ----------

export async function create(c) {
  const [result] = await db.execute(
    `INSERT INTO attendance_corrections (employee_id, work_date, requested_check_in, requested_check_out, reason)
     VALUES (?, ?, ?, ?, ?)`,
    [c.employeeId, c.workDate, c.checkIn, c.checkOut, c.reason]
  );
  return result.insertId;
}

export async function findAll(status) {
  const [rows] = await db.execute(
    `SELECT c.id, e.employee_code AS employeeCode, e.name,
            DATE_FORMAT(c.work_date, '%Y-%m-%d') AS workDate,
            DATE_FORMAT(c.requested_check_in, '%H:%i') AS checkIn,
            DATE_FORMAT(c.requested_check_out, '%H:%i') AS checkOut,
            c.reason, c.status, c.admin_note AS adminNote
     FROM attendance_corrections c
     JOIN employees e ON e.id = c.employee_id
     WHERE (? = '' OR c.status = ?)
     ORDER BY c.created_at DESC`,
    [status, status]
  );
  return rows;
}

export async function findByEmployee(employeeId) {
  const [rows] = await db.execute(
    `SELECT id,
            DATE_FORMAT(work_date, '%Y-%m-%d') AS workDate,
            DATE_FORMAT(requested_check_in, '%H:%i') AS checkIn,
            DATE_FORMAT(requested_check_out, '%H:%i') AS checkOut,
            reason, status, admin_note AS adminNote,
            DATE_FORMAT(created_at, '%Y-%m-%d %H:%i') AS createdAt,
            DATE_FORMAT(decided_at, '%Y-%m-%d %H:%i') AS decidedAt
     FROM attendance_corrections
     WHERE employee_id = ?
     ORDER BY created_at DESC`,
    [employeeId]
  );
  return rows;
}

// ---------- Transaction helpers (conn se chalte hain) ----------

export async function lock(conn, id) {
  const [rows] = await conn.execute(
    `SELECT id, employee_id AS employeeId,
            DATE_FORMAT(work_date, '%Y-%m-%d') AS workDate,
            DATE_FORMAT(requested_check_in, '%Y-%m-%d %H:%i:%s') AS requestedCheckIn,
            DATE_FORMAT(requested_check_out, '%Y-%m-%d %H:%i:%s') AS requestedCheckOut,
            status
     FROM attendance_corrections WHERE id = ? FOR UPDATE`,
    [id]
  );
  return rows[0] ?? null;
}

export async function lockAttendance(conn, employeeId, date) {
  const [rows] = await conn.execute(
    `SELECT id,
            DATE_FORMAT(check_in, '%Y-%m-%d %H:%i:%s') AS checkIn,
            DATE_FORMAT(check_out, '%Y-%m-%d %H:%i:%s') AS checkOut
     FROM attendance WHERE employee_id = ? AND work_date = ? FOR UPDATE`,
    [employeeId, date]
  );
  return rows[0] ?? null;
}

export async function insertAttendance(conn, a) {
  const [result] = await conn.execute(
    `INSERT INTO attendance (employee_id, work_date, check_in, check_out, status)
     VALUES (?, ?, ?, ?, ?)`,
    [a.employeeId, a.date, a.checkIn, a.checkOut, a.status]
  );
  return result.insertId;
}

export async function updateAttendance(conn, id, a) {
  await conn.execute(
    'UPDATE attendance SET check_in = ?, check_out = ?, status = ? WHERE id = ?',
    [a.checkIn, a.checkOut, a.status, id]
  );
}

export async function audit(conn, a) {
  await conn.execute(
    `INSERT INTO attendance_audit (attendance_id, correction_id, changed_by, field, old_value, new_value)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [a.attendanceId, a.correctionId ?? null, a.changedBy, a.field, a.oldValue ?? null, a.newValue ?? null]
  );
}

export async function setDecision(conn, id, status, note) {
  await conn.execute(
    'UPDATE attendance_corrections SET status = ?, admin_note = ?, decided_at = NOW() WHERE id = ?',
    [status, note, id]
  );
}