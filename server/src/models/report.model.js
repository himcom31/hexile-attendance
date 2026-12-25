import { db } from '../../config/db.js';

export async function activeEmployees(department) {
  const [rows] = await db.execute(
    `SELECT id, employee_code AS employeeCode, name, department,
            DATE_FORMAT(joining_date, '%Y-%m-%d') AS joiningDate
     FROM employees
     WHERE status = 'active' AND (? = '' OR department = ?)
     ORDER BY employee_code`,
    [department, department]
  );
  return rows;
}

export async function attendanceBetween(from, to) {
  const [rows] = await db.execute(
    `SELECT employee_id AS employeeId,
            DATE_FORMAT(work_date, '%Y-%m-%d') AS workDate,
            status,
            DATE_FORMAT(check_in, '%H:%i') AS checkIn,
            DATE_FORMAT(check_out, '%H:%i') AS checkOut,
            TIMESTAMPDIFF(MINUTE, check_in, check_out) AS workedMinutes
     FROM attendance
     WHERE work_date BETWEEN ? AND ?`,
    [from, to]
  );
  return rows;
}

export async function holidaysBetween(from, to) {
  const [rows] = await db.execute(
    `SELECT DATE_FORMAT(holiday_date, '%Y-%m-%d') AS date
     FROM holidays
     WHERE holiday_date BETWEEN ? AND ?`,
    [from, to]
  );
  return rows;
}

export async function approvedLeavesBetween(from, to) {
  const [rows] = await db.execute(
    `SELECT employee_id AS employeeId,
            DATE_FORMAT(from_date, '%Y-%m-%d') AS fromDate,
            DATE_FORMAT(to_date, '%Y-%m-%d') AS toDate
     FROM leave_requests
     WHERE status = 'approved' AND from_date <= ? AND to_date >= ?`,
    [to, from]
  );
  return rows;
}