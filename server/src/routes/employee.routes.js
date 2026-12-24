import { Router } from 'express';
import {
  list,
  departments,
  add,
  edit,
  registerFace,
} from '../controllers/employee.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';

const router = Router();
router.use(requireAdmin);

router.get('/', list);
router.get('/departments', departments);
router.post('/', add);
router.put('/:id', edit);
router.put('/:id/face', registerFace);

export default router;