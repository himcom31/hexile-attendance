import * as Correction from '../models/correction.model.js';
import * as Employee from '../models/employee.model.js';
import { getShift } from '../models/shift.model.js';
import { db } from '../../config/db.js';
import { istNow, toMinutes } from '../utils/time.js';
import { notifyEmployee } from '../utils/notify.js';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const httpError = (status, message) => Object.assign(new Error(message), { status });

// Check-in time se late ya present status nikalta hai
function statusFor(stamp, shift) {
  const hhmm = stamp.slice(11, 16);
  return toMinutes(hhmm) > toMinutes(shift.checkInTime) + shift.graceMinutes ? 'late' : 'present';
}

// ---------- Employee app: request banana ----------

export async function submit(req, res) {
  const { workDate, checkIn, checkOut } = req.body ?? {};
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';

  if (!DATE_PATTERN.test(workDate)) {
    return res.status(400).json({ message: 'Date must be in YYYY-MM-DD format' });
  }
  if (workDate > istNow().date) {
    return res.status(400).json({ message: 'Future date ki request nahi ho sakti' });
  }
  if (!checkIn && !checkOut) {
    return res.status(400).json({ message: 'Check-in ya check-out time daalein' });
  }
  if ((checkIn && !TIME_PATTERN.test(checkIn)) || (checkOut && !TIME_PATTERN.test(checkOut))) {
    return res.status(400).json({ message: 'Time must be in HH:MM format' });
  }
  if (checkIn && checkOut && checkOut <= checkIn) {
    return res.status(400).json({ message: 'Check-out time check-in ke baad hona chahiye' });
  }
  if (!reason || reason.length > 255) {
    return res.status(400).json({ message: 'Reason zaroori hai (max 255 characters)' });
  }

  const employee = await Employee.findById(req.employee.id);
  if (!employee || employee.status !== 'active') {
    return res.status(403).json({ message: 'Your account is inactive' });
  }

  const id = await Correction.create({
    employeeId: employee.id,
    workDate,
    checkIn: checkIn ? `${workDate} ${checkIn}:00` : null,
    checkOut: checkOut ? `${workDate} ${checkOut}:00` : null,
    reason,
  });
  res.status(201).json({ id, message: 'Request submitted' });
}

// ---------- Admin: list ----------

export async function list(req, res) {
  const status = ['pending', 'approved', 'rejected'].includes(req.query.status) ? req.query.status : '';
  res.json(await Correction.findAll(status));
}

// ---------- Admin: approve / reject ----------

// Approve hone par attendance update hoti hai aur har badle hue field ka audit likha jata hai
async function applyCorrection(conn, c, adminEmail) {
  const shift = await getShift();
  if (!shift) throw httpError(503, 'Shift timing set nahi hai. Pehle Shifts page par set karein.');

  const row = await Correction.lockAttendance(conn, c.employeeId, c.workDate);

  // Din ka record hi nahi hai (poora punch bhool gaye)
  if (!row) {
    if (!c.requestedCheckIn) {
      throw httpError(400, 'Is din ka record nahi hai, check-in time zaroori hai');
    }
    if (c.requestedCheckOut && c.requestedCheckOut <= c.requestedCheckIn) {
      throw httpError(400, 'Check-out check-in se pehle hai');
    }

    const attendanceId = await Correction.insertAttendance(conn, {
      employeeId: c.employeeId,
      date: c.workDate,
      checkIn: c.requestedCheckIn,
      checkOut: c.requestedCheckOut,
      status: statusFor(c.requestedCheckIn, shift),
    });

    await Correction.audit(conn, {
      attendanceId, correctionId: c.id, changedBy: adminEmail,
      field: 'check_in', oldValue: null, newValue: c.requestedCheckIn,
    });
    if (c.requestedCheckOut) {
      await Correction.audit(conn, {
        attendanceId, correctionId: c.id, changedBy: adminEmail,
        field: 'check_out', oldValue: null, newValue: c.requestedCheckOut,
      });
    }
    return;
  }

  // Existing record: jo field request mein nahi, wo same rahega
  const newIn = c.requestedCheckIn ?? row.checkIn;
  const newOut = c.requestedCheckOut ?? row.checkOut;
  if (newOut && newOut <= newIn) {
    throw httpError(400, 'Check-out check-in se pehle hai');
  }

  await Correction.updateAttendance(conn, row.id, {
    checkIn: newIn,
    checkOut: newOut,
    status: statusFor(newIn, shift),
  });

  if (c.requestedCheckIn && c.requestedCheckIn !== row.checkIn) {
    await Correction.audit(conn, {
      attendanceId: row.id, correctionId: c.id, changedBy: adminEmail,
      field: 'check_in', oldValue: row.checkIn, newValue: c.requestedCheckIn,
    });
  }
  if (c.requestedCheckOut && c.requestedCheckOut !== row.checkOut) {
    await Correction.audit(conn, {
      attendanceId: row.id, correctionId: c.id, changedBy: adminEmail,
      field: 'check_out', oldValue: row.checkOut, newValue: c.requestedCheckOut,
    });
  }
}

export async function decide(req, res) {
  const { action } = req.body ?? {};
  if (!['approve', 'reject'].includes(action)) {
    return res.status(400).json({ message: 'Action must be approve or reject' });
  }
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 255) : '';

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const correction = await Correction.lock(conn, req.params.id);
    if (!correction) throw httpError(404, 'Request not found');
    if (correction.status !== 'pending') throw httpError(409, 'This request is already decided');

    if (action === 'approve') {
      await applyCorrection(conn, correction, req.admin.email);
    }

    const status = action === 'approve' ? 'approved' : 'rejected';
    await Correction.setDecision(conn, correction.id, status, note || null);
    await conn.commit();
        notifyEmployee(correction.employeeId, 'Attendance correction', `Your correction request was ${status}.`);

    res.json({ ok: true, status });
  } catch (err) {
    await conn.rollback();
    if (err.status) return res.status(err.status).json({ message: err.message });
    throw err;
  } finally {
    conn.release();
  }
}

export async function mine(req, res) {
  res.json(await Correction.findByEmployee(req.employee.id));
}