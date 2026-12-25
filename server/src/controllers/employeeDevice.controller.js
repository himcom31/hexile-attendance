import * as Employee from '../models/employee.model.js';

// Employee app Expo push token save karti hai
export async function savePushToken(req, res) {
  const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
  if (!token.startsWith('ExponentPushToken[')) {
    return res.status(400).json({ message: 'Invalid push token' });
  }
  await Employee.savePushToken(req.employee.id, token);
  res.json({ ok: true });
}