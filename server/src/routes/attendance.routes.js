import { Router } from 'express';
import { list, audit } from '../controllers/adminAttendance.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';

const router = Router();
router.use(requireAdmin);

router.get('/', list);
router.get('/:id/audit', audit);

export default router;