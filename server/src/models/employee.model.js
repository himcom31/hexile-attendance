import { db } from '../../config/db.js';

const PUBLIC_FIELDS = `id, employee_code AS employeeCode, name, phone, department, designation,
  DATE_FORMAT(joining_date, '%Y-%m-%d') AS joiningDate,
  status, face_descriptor IS NOT NULL AS hasFace`;

export async function findAll() {
  const [rows] = await db.execute(`SELECT ${PUBLIC_FIELDS} FROM employees ORDER BY id DESC`);
  return rows;
}

export async function findById(id) {
  const [rows] = await db.execute(`SELECT ${PUBLIC_FIELDS} FROM employees WHERE id = ?`, [id]);
  return rows[0] ?? null;
}

export async function findByCodeAndPhone(employeeCode, phone) {
  const [rows] = await db.execute(
    `SELECT ${PUBLIC_FIELDS} FROM employees WHERE employee_code = ? AND phone = ?`,
    [employeeCode, phone]
  );
  return rows[0] ?? null;
}

export async function findFaceById(id) {
  const [rows] = await db.execute('SELECT face_descriptor FROM employees WHERE id = ?', [id]);
  const raw = rows[0]?.face_descriptor;
  return raw ? JSON.parse(raw) : null;
}

export async function findDepartments() {
  const [rows] = await db.execute(
    `SELECT DISTINCT department FROM employees
     WHERE department IS NOT NULL AND department <> ''
     ORDER BY department`
  );
  return rows.map((r) => r.department);
}

export async function create(e) {
  const [result] = await db.execute(
    `INSERT INTO employees (employee_code, name, phone, department, designation, joining_date)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [e.employeeCode, e.name, e.phone, e.department, e.designation, e.joiningDate]
  );
  return result.insertId;
}

export async function update(id, e) {
  const [result] = await db.execute(
    `UPDATE employees SET employee_code = ?, name = ?, phone = ?, department = ?,
     designation = ?, joining_date = ?, status = ? WHERE id = ?`,
    [e.employeeCode, e.name, e.phone, e.department, e.designation, e.joiningDate, e.status, id]
  );
  return result.affectedRows;
}

export async function saveFace(id, descriptor) {
  const [result] = await db.execute('UPDATE employees SET face_descriptor = ? WHERE id = ?', [
    JSON.stringify(descriptor),
    id,
  ]);
  return result.affectedRows;
}


export async function savePushToken(id, token) {
  await db.execute('UPDATE employees SET push_token = ? WHERE id = ?', [token, id]);
}

export async function findPushToken(id) {
  const [rows] = await db.execute('SELECT push_token AS pushToken FROM employees WHERE id = ?', [id]);
  return rows[0]?.pushToken ?? null;
}