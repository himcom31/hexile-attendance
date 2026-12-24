import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { login, me, changePassword } from '../controllers/auth.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: { message: 'Too many attempts. Try again after 15 minutes.' },
});

router.post('/login', loginLimiter, login);
router.get('/me', requireAdmin, me);
router.put('/password', requireAdmin, changePassword);

export default router;