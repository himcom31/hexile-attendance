import * as Employee from '../models/employee.model.js';
import * as Attendance from '../models/attendance.model.js';
import { getOffice } from '../models/office.model.js';
import { getShift } from '../models/shift.model.js';
import { istNow, toMinutes } from '../utils/time.js';
import { distanceMeters } from '../utils/geo.js';
import * as Holiday from '../models/holiday.model.js';
import { weekdayOf } from '../utils/dayType.js';

// Face distance ka limit. Chhota number = zyada strict. 0.5 se shuru karein, test karke badlein.
const FACE_MATCH_THRESHOLD = 0.5;

const fail = (status, message) => ({ ok: false, status, message });

// 128 numbers ke do face descriptors ke beech Euclidean distance
function faceDistance(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum);
}

// Check-in aur check-out dono ke liye: location, radius, face match
async function verifyPunch(req) {
  const { latitude, longitude, descriptor } = req.body ?? {};

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return fail(400, 'Location is required');
  }
  if (!Array.isArray(descriptor) || descriptor.length !== 128 || !descriptor.every(Number.isFinite)) {
    return fail(400, 'Face scan is required');
  }

  const employee = await Employee.findById(req.employee.id);
  if (!employee || employee.status !== 'active') return fail(403, 'Your account is inactive');

  const office = await getOffice();
  if (!office) return fail(503, 'Office location is not set. Ask admin.');

  const distance = distanceMeters(latitude, longitude, office.latitude, office.longitude);
  if (distance > office.radius) {
    return fail(403, `You are ${distance} m away from office. Allowed distance is ${office.radius} m.`);
  }

  const stored = await Employee.findFaceById(employee.id);
  if (!stored) return fail(403, 'Face not registered. Ask admin.');

  const score = faceDistance(descriptor, stored);
  if (score > FACE_MATCH_THRESHOLD) return fail(403, 'Face did not match');

  return {
    ok: true,
    latitude,
    longitude,
    distance,
    faceDistance: Number(score.toFixed(4)),
  };
}

export async function today(req, res) {
  const row = await Attendance.findToday(req.employee.id, istNow().date);
  res.json(row);
}

export async function checkIn(req, res) {
  const verified = await verifyPunch(req);
  if (!verified.ok) return res.status(verified.status).json({ message: verified.message });

  const now = istNow();
  if (await Attendance.findToday(req.employee.id, now.date)) {
    return res.status(409).json({ message: 'You have already checked in today' });
  }

  const shift = await getShift();
  if (!shift) return res.status(503).json({ message: 'Shift timing is not set. Ask admin.' });

  // Holiday ya weekly off par bhi check-in allowed hai (kaam par aana ho sakta hai)
  const holiday = await Holiday.isHoliday(now.date);
  const weeklyOff = shift.weeklyOffDays.includes(weekdayOf(now.date));
  const offDay = holiday ? 'holiday' : weeklyOff ? 'weekly_off' : null;

  // Off day par late nahi lagta, status present rahega
  const late = !offDay && now.minutes > toMinutes(shift.checkInTime) + shift.graceMinutes;
  const status = late ? 'late' : 'present';

  try {
    await Attendance.insertCheckIn({
      employeeId: req.employee.id,
      date: now.date,
      stamp: now.stamp,
      status,
      latitude: verified.latitude,
      longitude: verified.longitude,
      distance: verified.distance,
      faceDistance: verified.faceDistance,
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'You have already checked in today' });
    }
    throw err;
  }

  res.status(201).json({ message: 'Check-in saved', status, time: now.stamp, offDay });
}

export async function checkOut(req, res) {
  const verified = await verifyPunch(req);
  if (!verified.ok) return res.status(verified.status).json({ message: verified.message });

  const now = istNow();
  const row = await Attendance.findToday(req.employee.id, now.date);
  if (!row) return res.status(400).json({ message: 'Check-in first' });
  if (row.checkOut) return res.status(409).json({ message: 'You have already checked out today' });

  await Attendance.updateCheckOut(row.id, {
    stamp: now.stamp,
    latitude: verified.latitude,
    longitude: verified.longitude,
    distance: verified.distance,
    faceDistance: verified.faceDistance,
  });

  // Dono times IST wall clock hain, isliye UTC ki tarah parse karke difference nikal sakte hain
  const worked = Math.round(
    (new Date(now.stamp.replace(' ', 'T') + 'Z') - new Date(row.checkIn.replace(' ', 'T') + 'Z')) / 60000
  );
  res.json({ message: 'Check-out saved', time: now.stamp, workedMinutes: worked });
}