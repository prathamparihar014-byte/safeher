import { Router } from 'express';
import { z } from 'zod';
import {
  startJourney,
  getActiveJourney,
  checkInJourney,
  cancelJourney,
} from '../controllers/journeys.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const startJourneySchema = z.object({
  destination: z.string().trim().min(2).max(200),
  durationMinutes: z.number().min(1).max(720),
});

const router = Router();
router.use(requireAuth, requireRole('user'));

router.get('/active', getActiveJourney);
router.post('/', validate(startJourneySchema), startJourney);
router.post('/:id/checkin', checkInJourney);
router.post('/:id/cancel', cancelJourney);

export default router;
