import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { check, submit } from '../controllers/enrollment.controller.js';

const router = Router();

const submitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: { message: 'Bahut zyada koshish. Thodi der baad try karein.' },
});

router.get('/:token', check);
router.post('/:token/submit', submitLimiter, submit);

export default router;