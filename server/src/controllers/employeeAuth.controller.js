import jwt from 'jsonwebtoken';
import * as Employee from '../models/employee.model.js';

export async function login(req, res) {
  const employeeCode = typeof req.body?.employeeCode === 'string' ? req.body.employeeCode.trim() : '';
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  if (!employeeCode || !phone) {
    return res.status(400).json({ message: 'Employee ID and phone number are required' });
  }

  const employee = await Employee.findByCodeAndPhone(employeeCode, phone);
  if (!employee) return res.status(401).json({ message: 'Employee ID or phone number is wrong' });
  if (employee.status !== 'active') {
    return res.status(403).json({ message: 'Your account is inactive. Contact admin.' });
  }
  if (!employee.hasFace) {
    return res.status(403).json({ message: 'Face not registered. Ask admin to register your face.' });
  }

  const token = jwt.sign(
    { role: 'employee', id: employee.id, code: employee.employeeCode },
    process.env.JWT_SECRET,
    { expiresIn: '12h' }
  );
  res.json({ token, employee: { id: employee.id, employeeCode: employee.employeeCode, name: employee.name } });
}

export async function me(req, res) {
  const employee = await Employee.findById(req.employee.id);
  if (!employee || employee.status !== 'active') {
    return res.status(401).json({ message: 'Please log in' });
  }
  res.json(employee);
}