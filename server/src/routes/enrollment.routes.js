import { Router } from 'express';
import { createForEmployee, status, cancel } from '../controllers/enrollment.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';

const router = Router();
router.use(requireAdmin);

router.post('/', createForEmployee);
router.get('/:id', status);
router.put('/:id/cancel', cancel);

export default router;