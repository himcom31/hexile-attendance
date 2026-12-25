import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { login, me } from '../controllers/employeeAuth.controller.js';
import { today, checkIn, checkOut } from '../controllers/attendance.controller.js';
import { submit as submitCorrection, mine as myCorrections } from '../controllers/attendanceCorrection.controller.js';
import { myMonth } from '../controllers/employeeHistory.controller.js';
import { shift, holidays, office } from '../controllers/employeeMeta.controller.js';
import { submit as submitLeave, mine as myLeaves } from '../controllers/employeeLeave.controller.js';
import { savePushToken } from '../controllers/employeeDevice.controller.js';
import { requireEmployee } from '../middlewares/auth.middleware.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: { message: 'Too many attempts. Try again after 15 minutes.' },
});

const writeLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  keyGenerator: (req) => req.employee?.id ?? req.ip,
  message: { message: 'Too many requests. Try again shortly.' },
});

router.post('/login', loginLimiter, login);

router.get('/me', requireEmployee, me);
router.put('/push-token', requireEmployee, savePushToken);
router.get('/attendance/today', requireEmployee, today);
router.get('/attendance', requireEmployee, myMonth);
router.post('/attendance/check-in', requireEmployee, writeLimiter, checkIn);
router.post('/attendance/check-out', requireEmployee, writeLimiter, checkOut);
router.get('/attendance/corrections', requireEmployee, myCorrections);
router.post('/attendance/corrections', requireEmployee, writeLimiter, submitCorrection);
router.get('/leaves', requireEmployee, myLeaves);
router.post('/leaves', requireEmployee, writeLimiter, submitLeave);
router.get('/shift', requireEmployee, shift);
router.get('/holidays', requireEmployee, holidays);
router.get('/office', requireEmployee, office);

export default router;