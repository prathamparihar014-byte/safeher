import { AuditLog } from '../models/AuditLog.js';
import { logAudit } from '../utils/audit.js';

export async function getProfile(req, res) {
  return res.json({
    success: true,
    user: req.user.toSafeProfile({ includeMedical: true }),
  });
}

export async function updateProfile(req, res, next) {
  try {
    const { name, phone, language, theme, silentSos, medicalInfo } = req.body;
    const user = req.user;

    if (name !== undefined) user.name = name;
    if (phone !== undefined) user.phone = phone || undefined;
    if (language !== undefined) user.language = language;
    if (theme !== undefined) user.theme = theme;
    if (silentSos !== undefined) user.silentSos = silentSos;
    if (medicalInfo !== undefined) {
      user.setEncryptedMedicalInfo(medicalInfo);
    }

    await user.save();

    await logAudit({
      actorId: user._id,
      action: 'PROFILE_UPDATE',
      targetUserId: user._id,
      metadata: { updatedMedical: Boolean(medicalInfo) },
      req,
    });

    return res.json({
      success: true,
      user: user.toSafeProfile({ includeMedical: true }),
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyAuditLogs(req, res, next) {
  try {
    const logs = await AuditLog.find({
      $or: [{ actor: req.user._id }, { targetUser: req.user._id }],
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('actor', 'name role')
      .lean();

    return res.json({ success: true, logs });
  } catch (err) {
    next(err);
  }
}
