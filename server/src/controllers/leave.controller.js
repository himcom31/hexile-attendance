import * as Leave from '../models/leave.model.js';
import { db } from '../../config/db.js';
import { notifyEmployee } from '../utils/notify.js';
const NAME_MAX = 60;

// ---------- Leave types ----------

export async function listTypes(req, res) {
  res.json(await Leave.findTypes());
}

export async function addType(req, res) {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const annualQuota = req.body?.annualQuota;

  if (!name || name.length > NAME_MAX) {
    return res.status(400).json({ message: `Leave type name is required (max ${NAME_MAX} characters)` });
  }
  if (!Number.isInteger(annualQuota) || annualQuota < 0 || annualQuota > 365) {
    return res.status(400).json({ message: 'Annual quota must be a number between 0 and 365' });
  }

  try {
    const id = await Leave.createType(name, annualQuota);
    res.status(201).json({ id, name, annualQuota });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'This leave type already exists' });
    }
    throw err;
  }
}

export async function removeType(req, res) {
  try {
    const found = await Leave.removeType(req.params.id);
    if (!found) return res.status(404).json({ message: 'Leave type not found' });
    res.json({ ok: true });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ message: 'This leave type is used in leave requests and cannot be deleted' });
    }
    throw err;
  }
}

// ---------- Requests ----------

export async function listRequests(req, res) {
  const status = ['pending', 'approved', 'rejected'].includes(req.query.status) ? req.query.status : '';
  res.json(await Leave.findRequests(status));
}

// Approve ya reject. Approve par balance check hota hai, aur sab kuch ek transaction mein.
export async function decide(req, res) {
  const { action } = req.body ?? {};
  if (!['approve', 'reject'].includes(action)) {
    return res.status(400).json({ message: 'Action must be approve or reject' });
  }
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 255) : '';

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const request = await Leave.lockRequest(conn, req.params.id);
    if (!request) throw Object.assign(new Error('Leave request not found'), { status: 404 });
    if (request.status !== 'pending') {
      throw Object.assign(new Error('This request is already decided'), { status: 409 });
    }

    if (action === 'approve') {
      // Same employee ki do requests ek saath approve na hon, isliye employee row lock karte hain
      await Leave.lockEmployee(conn, request.employeeId);

      const type = await Leave.findTypeById(conn, request.leaveTypeId);
      const used = await Leave.usedDays(conn, request.employeeId, request.leaveTypeId, request.year);
      const left = type.annualQuota - used;
      if (request.days > left) {
        throw Object.assign(new Error(`Not enough balance. ${left} day(s) left`), { status: 400 });
      }
    }

    const status = action === 'approve' ? 'approved' : 'rejected';
    await Leave.setDecision(conn, request.id, status, note || null);
    await conn.commit();
        notifyEmployee(request.employeeId, 'Leave update', `Your leave request was ${status}.`);

    res.json({ ok: true, status });
  } catch (err) {
    await conn.rollback();
    if (err.status) return res.status(err.status).json({ message: err.message });
    throw err;
  } finally {
    conn.release();
  }
}