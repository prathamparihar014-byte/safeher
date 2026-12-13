import { Router } from 'express';
import {
  getAdminDashboard,
  getAnalytics,
  listUsers,
  toggleBlockUser,
  listAllReports,
  verifyReport,
  createPlace,
  deletePlace,
  listAllTrustedLinks,
  listAuditLogs,
} from '../controllers/admin.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth, requireRole('admin'));

router.get('/dashboard', getAdminDashboard);
router.get('/analytics', getAnalytics);
router.get('/users', listUsers);
router.patch('/users/:userId/block', toggleBlockUser);
router.get('/reports', listAllReports);
router.patch('/reports/:reportId', verifyReport);
router.post('/places', createPlace);
router.delete('/places/:placeId', deletePlace);
router.get('/trusted-links', listAllTrustedLinks);
router.get('/audit-logs', listAuditLogs);

export default router;
