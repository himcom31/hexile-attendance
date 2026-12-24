import { db } from '../../config/db.js';

export async function findAll() {
  const [rows] = await db.execute(
    `SELECT id, name, DATE_FORMAT(holiday_date, '%Y-%m-%d') AS date
     FROM holidays ORDER BY holiday_date`
  );
  return rows;
}

export async function create(name, date) {
  const [result] = await db.execute(
    'INSERT INTO holidays (name, holiday_date) VALUES (?, ?)',
    [name, date]
  );
  return result.insertId;
}

export async function remove(id) {
  const [result] = await db.execute('DELETE FROM holidays WHERE id = ?', [id]);
  return result.affectedRows;
}

export async function isHoliday(date) {
  const [rows] = await db.execute('SELECT 1 FROM holidays WHERE holiday_date = ? LIMIT 1', [date]);
  return rows.length > 0;
}