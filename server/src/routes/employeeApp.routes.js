import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { login, me } from '../controllers/employeeAuth.controller.js';
import { today, checkIn, checkOut } from '../controllers/attendance.controller.js';
import { submit, mine } from '../controllers/attendanceCorrection.controller.js';;
import { myMonth } from '../controllers/employeeHistory.controller.js';
import { requireEmployee } from '../middlewares/auth.middleware.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: { message: 'Too many attempts. Try again after 15 minutes.' },
});

router.post('/login', loginLimiter, login);
router.get('/me', requireEmployee, me);
router.get('/attendance/today', requireEmployee, today);
router.get('/attendance', requireEmployee, myMonth);
router.post('/attendance/check-in', requireEmployee, checkIn);
router.post('/attendance/check-out', requireEmployee, checkOut);
router.get('/attendance/corrections', requireEmployee, mine);
router.post('/attendance/corrections', requireEmployee, submit);

export default router;