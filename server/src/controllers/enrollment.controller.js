import crypto from 'crypto';
import * as Employee from '../models/employee.model.js';
import * as Enrollment from '../models/enrollment.model.js';
import { getOffice } from '../models/office.model.js';
import { distanceMeters } from '../utils/geo.js';

const TTL_SECONDS = 240;
const PUBLIC_APP_URL = process.env.PUBLIC_APP_URL || 'http://localhost:5173';
const hash = (token) => crypto.createHash('sha256').update(token).digest('hex');
const EXPIRED_MSG = 'This link has expired or was already used';

// ---------- Admin ----------

export async function createForEmployee(req, res) {
  const employeeId = Number(req.body?.employeeId);
  if (!Number.isInteger(employeeId)) {
    return res.status(400).json({ message: 'Employee ID missing' });
  }

  const employee = await Employee.findById(employeeId);
  if (!employee) return res.status(404).json({ message: 'Employee not found' });
  if (employee.status !== 'active') {
    return res.status(403).json({ message: 'Employee is inactive' });
  }

  const token = crypto.randomBytes(32).toString('base64url');
  const id = await Enrollment.createSession(employeeId, hash(token), TTL_SECONDS);
  res.status(201).json({ id, url: `${PUBLIC_APP_URL}/enroll/${token}`, ttlSeconds: TTL_SECONDS });
}

export async function status(req, res) {
  const session = await Enrollment.findStatus(req.params.id);
  if (!session) return res.status(404).json({ message: 'Session not found' });

  const current = session.status === 'waiting' && !session.valid ? 'expired' : session.status;
  res.json({ status: current });
}

export async function cancel(req, res) {
  await Enrollment.cancelSession(req.params.id);
  res.json({ ok: true });
}

// ---------- Public (employee phone) ----------

// Only tells valid or invalid, never the employee's name
export async function check(req, res) {
  const session = await Enrollment.findByHash(hash(req.params.token));
  res.json({ valid: Boolean(session && session.status === 'waiting' && session.valid) });
}

export async function submit(req, res) {
  const { employeeCode, phone, latitude, longitude, descriptor, livenessPassed } = req.body ?? {};

  const session = await Enrollment.findByHash(hash(req.params.token));
  if (!session || session.status !== 'waiting' || !session.valid) {
    return res.status(410).json({ message: EXPIRED_MSG });
  }

  // Liveness: the page must confirm a blink. Checked before anything is saved.
  if (livenessPassed !== true) {
    return res.status(403).json({ message: 'Blink check required. Please blink and try again.' });
  }

  // The QR belongs to one employee: ID and phone must match
  const employee = await Employee.findById(session.employeeId);
  const codeOk = employee?.employeeCode === String(employeeCode ?? '').trim();
  const phoneOk = employee?.phone === String(phone ?? '').trim();
  if (!employee || employee.status !== 'active' || !codeOk || !phoneOk) {
    return res.status(401).json({ message: 'Employee ID or phone number is wrong' });
  }

  // Must be inside the office radius
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return res.status(400).json({ message: 'Location is required' });
  }
  const office = await getOffice();
  if (!office) return res.status(503).json({ message: 'Office location is not set. Ask admin.' });
  if (distanceMeters(latitude, longitude, office.latitude, office.longitude) > office.radius) {
    return res.status(403).json({ message: 'You are outside the office area' });
  }

  if (!Array.isArray(descriptor) || descriptor.length !== 128 || !descriptor.every(Number.isFinite)) {
    return res.status(400).json({ message: 'Invalid face data' });
  }

  // Final atomic lock: one link can save a face only once
  const locked = await Enrollment.markDone(session.id);
  if (!locked) return res.status(410).json({ message: EXPIRED_MSG });

  await Employee.saveFace(employee.id, descriptor);
  res.json({ ok: true, message: 'Face registered' });
}