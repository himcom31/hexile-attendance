import { db } from '../../config/db.js';

export async function findAdminByEmail(email) {
  const [rows] = await db.execute('SELECT * FROM admins WHERE email = ?', [email]);
  return rows[0];
}

export async function findAdminById(id) {
  const [rows] = await db.execute('SELECT * FROM admins WHERE id = ?', [id]);
  return rows[0];
}

export async function saveAdmin(email, passwordHash) {
  await db.execute(
    `INSERT INTO admins (id, email, password_hash) VALUES (1, ?, ?)
     ON DUPLICATE KEY UPDATE email = ?, password_hash = ?`,
    [email, passwordHash, email, passwordHash]
  );
}

export async function updateAdminPassword(id, passwordHash) {
  await db.execute('UPDATE admins SET password_hash = ? WHERE id = ?', [passwordHash, id]);
}