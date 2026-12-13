import { Router } from 'express';
import multer from 'multer';
import {
  createReport,
  listReports,
  checkUnsafeProximity,
  listPlaces,
  getSafeRoute,
  subscribePush,
  getVapidPublicKey,
} from '../controllers/safety.controller.js';
import { requireAuth } from '../middleware/auth.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      return cb(new Error('Only image files are allowed for reports'));
    }
    cb(null, true);
  },
});

const router = Router();

router.get('/notifications/vapid-key', getVapidPublicKey);

router.use(requireAuth);

router.post('/reports', upload.single('photo'), createReport);
router.get('/reports', listReports);
router.get('/reports/proximity', checkUnsafeProximity);

router.get('/places', listPlaces);
router.get('/routes/safe', getSafeRoute);

router.post('/notifications/subscribe', subscribePush);

export default router;
