import { Router } from 'express';
import { monthly } from '../controllers/report.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/monthly', requireAdmin, monthly);

export default router;