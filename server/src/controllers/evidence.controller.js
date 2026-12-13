import { Alert } from '../models/Alert.js';
import { Evidence } from '../models/Evidence.js';
import { TrustedLink } from '../models/TrustedLink.js';
import { uploadEvidenceBuffer } from '../services/storage.service.js';
import { getIO } from '../services/socket.service.js';
import { logAudit } from '../utils/audit.js';

export async function uploadEvidence(req, res, next) {
  try {
    const { alertId } = req.params;
    const file = req.file;
    if (!file) {
      return res.status(400).json({ success: false, message: 'No evidence file provided' });
    }

    const alert = await Alert.findOne({ _id: alertId, user: req.user._id, status: 'active' });
    if (!alert) {
      return res.status(404).json({ success: false, message: 'Active alert not found' });
    }

    const ext = (file.originalname || '').toLowerCase();
    const type =
      file.mimetype.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/.test(ext)
        ? 'photo'
        : file.mimetype.startsWith('video/') || /\.(webm|mp4|mkv)$/.test(ext)
          ? 'video'
          : 'audio';

    const resourceType = type === 'photo' ? 'image' : 'video';
    const { url, publicId } = await uploadEvidenceBuffer({
      buffer: file.buffer,
      mimeType: file.mimetype,
      resourceType,
    });

    const evidence = await Evidence.create({
      alert: alert._id,
      user: req.user._id,
      type,
      url,
      publicId,
      mimeType: file.mimetype,
      sizeBytes: file.size,
      chunkIndex: Number(req.body?.chunkIndex) || 0,
    });

    const io = getIO();
    if (io) {
      io.to(`alert:${alert._id}`).to('admin').emit('evidence-added', {
        alertId: String(alert._id),
        evidence,
      });
    }

    await logAudit({
      actorId: req.user._id,
      action: 'EVIDENCE_UPLOAD',
      targetUserId: req.user._id,
      metadata: { alertId: String(alert._id), type },
      req,
    });

    return res.status(201).json({ success: true, evidence });
  } catch (err) {
    next(err);
  }
}

export async function listEvidence(req, res, next) {
  try {
    const { alertId } = req.params;
    const alert = await Alert.findById(alertId);
    if (!alert) {
      return res.status(404).json({ success: false, message: 'Alert not found' });
    }

    if (req.user.role === 'user' && String(alert.user) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    if (req.user.role === 'trusted') {
      const link = await TrustedLink.findOne({
        user: alert.user,
        trusted: req.user._id,
        status: 'approved',
      });
      if (!link) {
        return res.status(403).json({ success: false, message: 'Access denied' });
      }
    }

    const evidence = await Evidence.find({ alert: alert._id }).sort({ timestamp: 1 }).lean();
    return res.json({ success: true, evidence });
  } catch (err) {
    next(err);
  }
}
