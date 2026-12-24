import * as Employee from '../models/employee.model.js';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function readBody(body = {}) {
  const text = (value) => (typeof value === 'string' ? value.trim() : '');
  return {
    employeeCode: text(body.employeeCode),
    name: text(body.name),
    phone: text(body.phone),
    department: text(body.department),
    designation: text(body.designation),
    joiningDate: text(body.joiningDate) || null,
    status: body.status === 'inactive' ? 'inactive' : 'active',
  };
}

function validate(e) {
  if (!e.employeeCode || !e.name) return 'Employee ID and name are required';
  if (!/^\d{10}$/.test(e.phone)) return 'Phone number must be 10 digits';
  if (e.joiningDate && !DATE_PATTERN.test(e.joiningDate)) {
    return 'Joining date must be in YYYY-MM-DD format';
  }
  return null;
}

function handleDuplicate(err, res) {
  if (err.code !== 'ER_DUP_ENTRY') throw err;
  res.status(409).json({ message: 'Employee ID or phone number already exists' });
}

export async function list(req, res) {
  res.json(await Employee.findAll());
}

export async function departments(req, res) {
  res.json(await Employee.findDepartments());
}

export async function add(req, res) {
  const employee = readBody(req.body);
  const error = validate(employee);
  if (error) return res.status(400).json({ message: error });

  try {
    const id = await Employee.create(employee);
    res.status(201).json({ id });
  } catch (err) {
    handleDuplicate(err, res);
  }
}

export async function edit(req, res) {
  const employee = readBody(req.body);
  const error = validate(employee);
  if (error) return res.status(400).json({ message: error });

  try {
    const found = await Employee.update(req.params.id, employee);
    if (!found) return res.status(404).json({ message: 'Employee not found' });
    res.json({ ok: true });
  } catch (err) {
    handleDuplicate(err, res);
  }
}

export async function registerFace(req, res) {
  const { descriptor } = req.body ?? {};
  const valid =
    Array.isArray(descriptor) && descriptor.length === 128 && descriptor.every(Number.isFinite);
  if (!valid) return res.status(400).json({ message: 'Invalid face data' });

  const found = await Employee.saveFace(req.params.id, descriptor);
  if (!found) return res.status(404).json({ message: 'Employee not found' });
  res.json({ ok: true });
}