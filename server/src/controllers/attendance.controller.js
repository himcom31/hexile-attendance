import * as Employee from '../models/employee.model.js';
import * as Attendance from '../models/attendance.model.js';
import * as Holiday from '../models/holiday.model.js';
import { getOffice } from '../models/office.model.js';
import { getShift } from '../models/shift.model.js';
import { istNow, toMinutes } from '../utils/time.js';
import { distanceMeters } from '../utils/geo.js';
import { weekdayOf } from '../utils/dayType.js';

// Face distance limit. Smaller = stricter. Tune after real-device testing.
const FACE_MATCH_THRESHOLD = 0.5;

const fail = (status, message) => ({ ok: false, status, message });

// Euclidean distance between two 128-number face descriptors
function faceDistance(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum);
}

// Shared checks for check-in and check-out: location, radius, face match, mock GPS
async function verifyPunch(req) {
  const { latitude, longitude, descriptor, isMock = false } = req.body ?? {};

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return fail(400, 'Location is required');
  }
  if (!Array.isArray(descriptor) || descriptor.length !== 128 || !descriptor.every(Number.isFinite)) {
    return fail(400, 'Face scan is required');
  }

  // Mock GPS is blocked (remove this block if you only want to log it)
  if (Boolean(isMock)) {
    return fail(403, 'Mock location is not allowed. Turn off mock GPS and try again.');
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
    employee,
    latitude,
    longitude,
    distance,
    faceDistance: Number(score.toFixed(4)),
    isMock: Boolean(isMock),
    livenessPassed: false,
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
  const employee = verified.employee;

  if (employee.joiningDate && now.date < employee.joiningDate) {
    return res.status(403).json({ message: 'Your joining date has not started yet' });
  }

  if (await Attendance.findToday(employee.id, now.date)) {
    return res.status(409).json({ message: 'You have already checked in today' });
  }

  const shift = await getShift();
  if (!shift) return res.status(503).json({ message: 'Shift timing is not set. Ask admin.' });

  const holiday = await Holiday.isHoliday(now.date);
  const weeklyOff = shift.weeklyOffDays.includes(weekdayOf(now.date));
  if (holiday || weeklyOff) {
    return res.status(403).json({ message: 'Today is a holiday or weekly off. Check-in is not needed.' });
  }

  const late = now.minutes > toMinutes(shift.checkInTime) + shift.graceMinutes;
  const status = late ? 'late' : 'present';

  try {
    await Attendance.insertCheckIn({
      employeeId: employee.id,
      date: now.date,
      stamp: now.stamp,
      status,
      latitude: verified.latitude,
      longitude: verified.longitude,
      distance: verified.distance,
      faceDistance: verified.faceDistance,
      isMock: verified.isMock,
      livenessPassed: verified.livenessPassed,
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'You have already checked in today' });
    }
    throw err;
  }

  res.status(201).json({ message: 'Check-in saved', status, time: now.stamp });
}

export async function checkOut(req, res) {
  const verified = await verifyPunch(req);
  if (!verified.ok) return res.status(verified.status).json({ message: verified.message });

  const now = istNow();
  const row = await Attendance.findToday(verified.employee.id, now.date);
  if (!row) return res.status(400).json({ message: 'Check in first' });
  if (row.checkOut) return res.status(409).json({ message: 'You have already checked out today' });

  await Attendance.updateCheckOut(row.id, {
    stamp: now.stamp,
    latitude: verified.latitude,
    longitude: verified.longitude,
    distance: verified.distance,
    faceDistance: verified.faceDistance,
  });

  // Both times are IST wall clock, so parsing them as UTC gives the correct difference
  const worked = Math.round(
    (new Date(now.stamp.replace(' ', 'T') + 'Z') - new Date(row.checkIn.replace(' ', 'T') + 'Z')) / 60000
  );
  res.json({ message: 'Check-out saved', time: now.stamp, workedMinutes: worked });
}