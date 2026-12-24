import { Router } from 'express';
import { list, add, remove } from '../controllers/holiday.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';

const router = Router();
router.use(requireAdmin);

router.get('/', list);
router.post('/', add);
router.delete('/:id', remove);

export default router;