import { Router } from 'express';
import { listTypes, addType, removeType, listRequests, decide } from '../controllers/leave.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';

const router = Router();
router.use(requireAdmin);

router.get('/types', listTypes);
router.post('/types', addType);
router.delete('/types/:id', removeType);

router.get('/requests', listRequests);
router.put('/requests/:id/decision', decide);

export default router;