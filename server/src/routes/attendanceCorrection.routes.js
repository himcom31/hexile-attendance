import { Router } from 'express';
import { list, decide } from '../controllers/attendanceCorrection.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';

const router = Router();
router.use(requireAdmin);

router.get('/', list);
router.put('/:id/decision', decide);

export default router;