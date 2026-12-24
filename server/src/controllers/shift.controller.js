import { getShift, saveShift } from '../models/shift.model.js';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function show(req, res) {
  res.json((await getShift()) ?? null);
}

export async function update(req, res) {
  const { checkInTime, checkOutTime, graceMinutes = 0, weeklyOffDays = [] } = req.body ?? {};

  if (!TIME_PATTERN.test(checkInTime) || !TIME_PATTERN.test(checkOutTime)) {
    return res.status(400).json({ message: 'Time must be in HH:MM format' });
  }
  if (checkOutTime <= checkInTime) {
    return res.status(400).json({ message: 'Check-out time must be after check-in time' });
  }
  if (!Number.isInteger(graceMinutes) || graceMinutes < 0 || graceMinutes > 120) {
    return res.status(400).json({ message: 'Grace minutes must be between 0 and 120' });
  }
  if (
    !Array.isArray(weeklyOffDays) ||
    !weeklyOffDays.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)
  ) {
    return res.status(400).json({ message: 'Weekly off days must be between 0 (Sun) and 6 (Sat)' });
  }

  const unique = [...new Set(weeklyOffDays)].sort((a, b) => a - b);
  await saveShift(checkInTime, checkOutTime, graceMinutes, unique);
  res.json(await getShift());
}