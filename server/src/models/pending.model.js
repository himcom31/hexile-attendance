import { db } from '../../config/db.js';

export async function countPending() {
  const [rows] = await db.execute(
    `SELECT
       (SELECT COUNT(*) FROM leave_requests WHERE status = 'pending') AS leaves,
       (SELECT COUNT(*) FROM attendance_corrections WHERE status = 'pending') AS corrections`
  );
  return { leaves: Number(rows[0].leaves), corrections: Number(rows[0].corrections) };
}