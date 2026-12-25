import { db } from '../../config/db.js';

export async function findByDate(date, department) {
  const [rows] = await db.execute(
    `SELECT a.id, e.employee_code AS employeeCode, e.name, e.department, a.status,
            DATE_FORMAT(a.check_in, '%H:%i') AS checkIn,
            DATE_FORMAT(a.check_out, '%H:%i') AS checkOut,
            TIMESTAMPDIFF(MINUTE, a.check_in, a.check_out) AS workedMinutes,
            a.check_in_distance_m AS distance,
            a.is_mock AS isMock,
            a.liveness_passed AS livenessPassed
     FROM attendance a
     JOIN employees e ON e.id = a.employee_id
     WHERE a.work_date = ? AND (? = '' OR e.department = ?)
     ORDER BY e.name`,
    [date, department, department]
  );
  return rows;
}

export async function countActive(department) {
  const [rows] = await db.execute(
    `SELECT COUNT(*) AS total FROM employees
     WHERE status = 'active' AND (? = '' OR department = ?)`,
    [department, department]
  );
  return rows[0].total;
}

// Active employees jo us din na present hain, na approved leave par
export async function countAbsent(date) {
  const [rows] = await db.execute(
    `SELECT COUNT(*) AS total FROM employees e
     WHERE e.status = 'active'
       AND (e.joining_date IS NULL OR e.joining_date <= ?)
       AND NOT EXISTS (
         SELECT 1 FROM attendance a WHERE a.employee_id = e.id AND a.work_date = ?
       )
       AND NOT EXISTS (
         SELECT 1 FROM leave_requests l
         WHERE l.employee_id = e.id AND l.status = 'approved' AND ? BETWEEN l.from_date AND l.to_date
       )`,
    [date, date, date]
  );
  return Number(rows[0].total);
}

// Department ke hisaab se total aur present count
export async function departmentBreakdown(date) {
  const [rows] = await db.execute(
    `SELECT COALESCE(NULLIF(e.department, ''), 'Unassigned') AS department,
            COUNT(*) AS total,
            SUM(CASE WHEN a.id IS NOT NULL THEN 1 ELSE 0 END) AS present
     FROM employees e
     LEFT JOIN attendance a ON a.employee_id = e.id AND a.work_date = ?
     WHERE e.status = 'active'
     GROUP BY department
     ORDER BY department`,
    [date]
  );
  return rows.map((r) => ({ ...r, total: Number(r.total), present: Number(r.present) }));
}

export async function findAudit(attendanceId) {
  const [rows] = await db.execute(
    `SELECT changed_by AS changedBy, field,
            old_value AS oldValue, new_value AS newValue,
            DATE_FORMAT(changed_at, '%Y-%m-%d %H:%i') AS changedAt
     FROM attendance_audit
     WHERE attendance_id = ?
     ORDER BY changed_at DESC, id DESC`,
    [attendanceId]
  );
  return rows;
}