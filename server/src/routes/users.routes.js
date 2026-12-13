import { Router } from 'express';
import { getProfile, updateProfile, getMyAuditLogs } from '../controllers/users.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { updateProfileSchema } from '../validators/users.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/me', getProfile);
router.patch('/me', validate(updateProfileSchema), updateProfile);
router.get('/me/audit-logs', getMyAuditLogs);

export default router;
