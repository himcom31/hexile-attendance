import * as Leave from '../models/leave.model.js';
import * as Employee from '../models/employee.model.js';
import { istNow } from '../utils/time.js';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export async function submit(req, res) {
  const leaveTypeId = Number(req.body?.leaveTypeId);
  const fromDate = typeof req.body?.fromDate === 'string' ? req.body.fromDate.trim() : '';
  const toDate = typeof req.body?.toDate === 'string' ? req.body.toDate.trim() : '';
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';

  if (!Number.isInteger(leaveTypeId)) return res.status(400).json({ message: 'Leave type chunein' });
  if (!DATE_PATTERN.test(fromDate) || !DATE_PATTERN.test(toDate)) {
    return res.status(400).json({ message: 'Dates must be in YYYY-MM-DD format' });
  }
  if (toDate < fromDate) return res.status(400).json({ message: 'To date cannot be before from date' });
  if (fromDate < istNow().date) {
    return res.status(400).json({ message: 'Leave cannot be applied for past dates' });
  }
  if (!reason || reason.length > 255) {
    return res.status(400).json({ message: 'Reason is required (max 255 characters)' });
  }

  const employee = await Employee.findById(req.employee.id);
  if (!employee || employee.status !== 'active') {
    return res.status(403).json({ message: 'Your account is inactive' });
  }

  if (await Leave.hasOverlap(employee.id, fromDate, toDate)) {
    return res.status(409).json({ message: 'A leave request already exists for this date range' });
  }

  // Quota check at submit time, so the employee knows immediately
  const year = Number(fromDate.slice(0, 4));
  const types = await Leave.balanceByEmployee(employee.id, year);
  const type = types.find((t) => t.id === leaveTypeId);
  if (!type) return res.status(400).json({ message: 'Leave type not found' });

  const days = Math.round((new Date(toDate) - new Date(fromDate)) / 86400000) + 1;
  if (days > type.left) {
    return res.status(400).json({ message: `Not enough balance. ${type.left} day(s) left` });
  }

  const id = await Leave.createRequest({
    employeeId: employee.id,
    leaveTypeId,
    fromDate,
    toDate,
    reason,
  });
  res.status(201).json({ id, message: 'Leave request submitted' });
}

export async function mine(req, res) {
  const year = Number(istNow().date.slice(0, 4));
  const [requests, balance] = await Promise.all([
    Leave.findRequestsByEmployee(req.employee.id),
    Leave.balanceByEmployee(req.employee.id, year),
  ]);
  res.json({ balance, requests });
}