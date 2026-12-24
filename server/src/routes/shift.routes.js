import { Router } from 'express';
import { show, update } from '../controllers/shift.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/', requireAdmin, show);
router.put('/', requireAdmin, update);

export default router;