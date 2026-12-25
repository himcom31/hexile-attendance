import { db } from '../../config/db.js';

// ---------- Leave types ----------

export async function findTypes() {
  const [rows] = await db.execute(
    'SELECT id, name, annual_quota AS annualQuota FROM leave_types ORDER BY name'
  );
  return rows;
}

export async function createType(name, annualQuota) {
  const [result] = await db.execute(
    'INSERT INTO leave_types (name, annual_quota) VALUES (?, ?)',
    [name, annualQuota]
  );
  return result.insertId;
}

export async function removeType(id) {
  const [result] = await db.execute('DELETE FROM leave_types WHERE id = ?', [id]);
  return result.affectedRows;
}

// ---------- Requests ----------

export async function findRequests(status) {
  const [rows] = await db.execute(
    `SELECT r.id, e.employee_code AS employeeCode, e.name, t.name AS leaveType,
            DATE_FORMAT(r.from_date, '%Y-%m-%d') AS fromDate,
            DATE_FORMAT(r.to_date, '%Y-%m-%d') AS toDate,
            DATEDIFF(r.to_date, r.from_date) + 1 AS days,
            r.reason, r.status, r.admin_note AS adminNote
     FROM leave_requests r
     JOIN employees e ON e.id = r.employee_id
     JOIN leave_types t ON t.id = r.leave_type_id
     WHERE (? = '' OR r.status = ?)
     ORDER BY r.created_at DESC`,
    [status, status]
  );
  return rows;
}

export async function countOnLeave(date) {
  const [rows] = await db.execute(
    `SELECT COUNT(DISTINCT employee_id) AS total FROM leave_requests
     WHERE status = 'approved' AND ? BETWEEN from_date AND to_date`,
    [date]
  );
  return rows[0].total;
}

// ---------- Transaction helpers (conn se chalte hain) ----------

export async function lockEmployee(conn, employeeId) {
  await conn.execute('SELECT id FROM employees WHERE id = ? FOR UPDATE', [employeeId]);
}

export async function lockRequest(conn, id) {
  const [rows] = await conn.execute(
    `SELECT id, employee_id AS employeeId, leave_type_id AS leaveTypeId, status,
            DATEDIFF(to_date, from_date) + 1 AS days, YEAR(from_date) AS year
     FROM leave_requests WHERE id = ? FOR UPDATE`,
    [id]
  );
  return rows[0] ?? null;
}

export async function findTypeById(conn, id) {
  const [rows] = await conn.execute(
    'SELECT annual_quota AS annualQuota FROM leave_types WHERE id = ?',
    [id]
  );
  return rows[0] ?? null;
}

export async function usedDays(conn, employeeId, leaveTypeId, year) {
  const [rows] = await conn.execute(
    `SELECT COALESCE(SUM(DATEDIFF(to_date, from_date) + 1), 0) AS used
     FROM leave_requests
     WHERE employee_id = ? AND leave_type_id = ? AND status = 'approved' AND YEAR(from_date) = ?`,
    [employeeId, leaveTypeId, year]
  );
  return Number(rows[0].used);
}

export async function setDecision(conn, id, status, note) {
  await conn.execute(
    'UPDATE leave_requests SET status = ?, admin_note = ?, decided_at = NOW() WHERE id = ?',
    [status, note, id]
  );
}

export async function createRequest(r) {
  const [result] = await db.execute(
    `INSERT INTO leave_requests (employee_id, leave_type_id, from_date, to_date, reason)
     VALUES (?, ?, ?, ?, ?)`,
    [r.employeeId, r.leaveTypeId, r.fromDate, r.toDate, r.reason]
  );
  return result.insertId;
}

export async function findRequestsByEmployee(employeeId) {
  const [rows] = await db.execute(
    `SELECT r.id, t.name AS leaveType,
            DATE_FORMAT(r.from_date, '%Y-%m-%d') AS fromDate,
            DATE_FORMAT(r.to_date, '%Y-%m-%d') AS toDate,
            DATEDIFF(r.to_date, r.from_date) + 1 AS days,
            r.reason, r.status, r.admin_note AS adminNote,
            DATE_FORMAT(r.created_at, '%Y-%m-%d %H:%i') AS createdAt
     FROM leave_requests r
     JOIN leave_types t ON t.id = r.leave_type_id
     WHERE r.employee_id = ?
     ORDER BY r.created_at DESC`,
    [employeeId]
  );
  return rows;
}

// Overlap check: is employee ki koi pending ya approved leave is range se takrati hai?
export async function hasOverlap(employeeId, fromDate, toDate) {
  const [rows] = await db.execute(
    `SELECT 1 FROM leave_requests
     WHERE employee_id = ? AND status IN ('pending', 'approved')
       AND from_date <= ? AND to_date >= ?
     LIMIT 1`,
    [employeeId, toDate, fromDate]
  );
  return rows.length > 0;
}

// Balance: type ka quota minus approved days (is saal ke)
export async function balanceByEmployee(employeeId, year) {
  const [types] = await db.execute(
    'SELECT id, name, annual_quota AS annualQuota FROM leave_types ORDER BY name'
  );
  const [used] = await db.execute(
    `SELECT leave_type_id AS leaveTypeId,
            COALESCE(SUM(DATEDIFF(to_date, from_date) + 1), 0) AS used
     FROM leave_requests
     WHERE employee_id = ? AND status = 'approved' AND YEAR(from_date) = ?
     GROUP BY leave_type_id`,
    [employeeId, year]
  );
  const usedMap = new Map(used.map((u) => [u.leaveTypeId, Number(u.used)]));
  return types.map((t) => {
    const usedDays = usedMap.get(t.id) ?? 0;
    return { id: t.id, name: t.name, annualQuota: t.annualQuota, used: usedDays, left: t.annualQuota - usedDays };
  });
}