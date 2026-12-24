import { db } from '../../config/db.js';

// Naya session banane se pehle purane waiting sessions cancel
export async function createSession(employeeId, tokenHash, ttlSeconds) {
  await db.execute(
    `UPDATE face_enrollments SET status = 'cancelled'
     WHERE employee_id = ? AND status = 'waiting'`,
    [employeeId]
  );
  const [result] = await db.execute(
    `INSERT INTO face_enrollments (employee_id, token_hash, expires_at)
     VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ${Number(ttlSeconds)} SECOND))`,
    [employeeId, tokenHash]
  );
  return result.insertId;
}

export async function findByHash(tokenHash) {
  const [rows] = await db.execute(
    `SELECT id, employee_id AS employeeId, status, expires_at > NOW() AS valid
     FROM face_enrollments WHERE token_hash = ?`,
    [tokenHash]
  );
  const row = rows[0];
  return row
    ? { id: row.id, employeeId: row.employeeId, status: row.status, valid: Boolean(row.valid) }
    : null;
}

export async function findStatus(id) {
  const [rows] = await db.execute(
    'SELECT status, expires_at > NOW() AS valid FROM face_enrollments WHERE id = ?',
    [id]
  );
  const row = rows[0];
  return row ? { status: row.status, valid: Boolean(row.valid) } : null;
}

// Atomic: sirf tab true jab session abhi waiting aur valid ho
export async function markDone(id) {
  const [result] = await db.execute(
    `UPDATE face_enrollments SET status = 'done'
     WHERE id = ? AND status = 'waiting' AND expires_at > NOW()`,
    [id]
  );
  return result.affectedRows === 1;
}

export async function cancelSession(id) {
  const [result] = await db.execute(
    `UPDATE face_enrollments SET status = 'cancelled'
     WHERE id = ? AND status = 'waiting'`,
    [id]
  );
  return result.affectedRows;
}