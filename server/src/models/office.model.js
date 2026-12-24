import { db } from '../../config/db.js';

export async function getOffice() {
  const [rows] = await db.execute(
    'SELECT latitude, longitude, radius_m AS radius FROM office_location WHERE id = 1'
  );
  const office = rows[0];
  if (!office) return null;
  return {
    latitude: Number(office.latitude),
    longitude: Number(office.longitude),
    radius: office.radius,
  };
}

export async function saveOffice(latitude, longitude, radius) {
  await db.execute(
    `INSERT INTO office_location (id, latitude, longitude, radius_m) VALUES (1, ?, ?, ?)
     ON DUPLICATE KEY UPDATE latitude = ?, longitude = ?, radius_m = ?`,
    [latitude, longitude, radius, latitude, longitude, radius]
  );
}