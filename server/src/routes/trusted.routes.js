import { Router } from 'express';
import {
  generateCode,
  inviteTrusted,
  redeemCode,
  listMyTrusted,
  listLinkedUsers,
  respondToRequest,
  acceptInvite,
  togglePause,
  updatePermissions,
  removeTrusted,
} from '../controllers/trusted.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  inviteTrustedSchema,
  redeemPairingCodeSchema,
  respondPairingSchema,
  updatePermissionsSchema,
} from '../validators/trusted.validator.js';

const router = Router();

router.use(requireAuth);

// User (girl) endpoints
router.get('/', requireRole('user'), listMyTrusted);
router.post('/code', requireRole('user'), generateCode);
router.post('/invite', requireRole('user'), validate(inviteTrustedSchema), inviteTrusted);
router.patch('/:linkId/respond', requireRole('user'), validate(respondPairingSchema), respondToRequest);
router.patch('/:linkId/pause', requireRole('user'), togglePause);
router.patch('/:linkId', requireRole('user'), validate(updatePermissionsSchema), updatePermissions);

// Trusted person endpoints
router.get('/linked-users', requireRole('trusted'), listLinkedUsers);
router.post('/redeem', requireRole('trusted'), validate(redeemPairingCodeSchema), redeemCode);
router.patch('/:linkId/accept', requireRole('trusted'), validate(respondPairingSchema), acceptInvite);

// Either party can remove/revoke
router.delete('/:linkId', requireRole('user', 'trusted'), removeTrusted);

export default router;
