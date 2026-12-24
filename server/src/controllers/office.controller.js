import { getOffice, saveOffice } from '../models/office.model.js';

export async function show(req, res) {
  res.json(await getOffice());
}

export async function update(req, res) {
  const { latitude, longitude, radius } = req.body ?? {};

  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90) {
    return res.status(400).json({ message: 'Invalid latitude' });
  }
  if (!Number.isFinite(longitude) || Math.abs(longitude) > 180) {
    return res.status(400).json({ message: 'Invalid longitude' });
  }
  if (!Number.isInteger(radius) || radius < 20 || radius > 1000) {
    return res.status(400).json({ message: 'Radius must be between 20 and 1000 metres' });
  }

  await saveOffice(latitude, longitude, radius);
  res.json(await getOffice());
}