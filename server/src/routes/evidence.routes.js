import { Router } from 'express';
import multer from 'multer';
import { uploadEvidence, listEvidence } from '../controllers/evidence.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed =
      file.mimetype.startsWith('image/') ||
      file.mimetype.startsWith('video/') ||
      file.mimetype.startsWith('audio/') ||
      /\.(webm|mp4|mkv|ogg|wav|jpg|jpeg|png|webp)$/i.test(file.originalname || '');
    if (!allowed) {
      const err = new Error(`Unsupported evidence file type: ${file.mimetype}`);
      err.statusCode = 400;
      return cb(err);
    }
    cb(null, true);
  },
});

const router = Router();

router.use(requireAuth);
router.post('/:alertId', requireRole('user'), upload.single('file'), uploadEvidence);
router.get('/:alertId', listEvidence);

export default router;
