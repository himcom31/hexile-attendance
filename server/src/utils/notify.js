import * as Employee from '../models/employee.model.js';
import { sendPush } from './push.js';

export async function notifyEmployee(employeeId, title, body) {
  const token = await Employee.findPushToken(employeeId);
  await sendPush(token, title, body);
}