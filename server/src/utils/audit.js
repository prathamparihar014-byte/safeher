import { AuditLog } from '../models/AuditLog.js';

export async function logAudit({ actorId, action, targetUserId = null, metadata = {}, req = null }) {
  try {
    await AuditLog.create({
      actor: actorId || undefined,
      action,
      targetUser: targetUserId || undefined,
      metadata,
      ip: req?.ip || req?.socket?.remoteAddress || '',
      userAgent: req?.get?.('user-agent') || '',
    });
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('AuditLog error:', err.message);
    }
  }
}
