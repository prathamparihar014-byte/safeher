import { Router } from 'express';
import { z } from 'zod';
import {
  triggerSos,
  getActiveAlerts,
  addLocation,
  markSafe,
  markResponded,
  listAlerts,
  getAlertDetail,
  trackByToken,
} from '../controllers/alerts.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const sosSchema = z.object({
  triggerType: z.enum(['button', 'shake', 'voice', 'noise', 'journey', 'manual_share', 'silent']).optional(),
  silent: z.boolean().optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  accuracy: z.number().nonnegative().optional(),
  batteryLevel: z.number().min(0).max(100).optional(),
});

const locationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().nonnegative().optional(),
  speed: z.number().optional(),
  batteryLevel: z.number().min(0).max(100).optional(),
});

const router = Router();

// Public no-login tracking link endpoint (expires immediately when alert ends)
router.get('/track/:token', trackByToken);

router.use(requireAuth);

router.post('/sos', requireRole('user'), validate(sosSchema), triggerSos);
router.get('/active', getActiveAlerts);
router.get('/', listAlerts);
router.get('/:id', getAlertDetail);
router.post('/:id/location', requireRole('user'), validate(locationSchema), addLocation);
router.post('/:id/safe', requireRole('user'), markSafe);
router.post('/:id/respond', requireRole('trusted'), markResponded);

export default router;
