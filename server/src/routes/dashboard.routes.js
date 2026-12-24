import { Router } from 'express';
import { summary, pending } from '../controllers/dashboard.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';

const router = Router();
router.use(requireAdmin);

router.get('/', summary);
router.get('/pending', pending);

export default router;