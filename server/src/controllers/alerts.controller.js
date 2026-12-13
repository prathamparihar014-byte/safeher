import { Alert } from '../models/Alert.js';
import { LocationPoint } from '../models/LocationPoint.js';
import { Evidence } from '../models/Evidence.js';
import { TrustedLink } from '../models/TrustedLink.js';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { generateSecureToken, hashToken } from '../utils/crypto.js';
import { logAudit } from '../utils/audit.js';
import { buildWhatsAppShareUrl, notifyTrustedContacts } from '../services/notifications.service.js';
import { getIO } from '../services/socket.service.js';

export async function createSosAlertForUser({
  user,
  triggerType = 'button',
  silent = false,
  lat,
  lng,
  accuracy,
  batteryLevel,
  req = null,
}) {
  const trackingToken = generateSecureToken(24);
  const trackingUrl = `${env.clientUrl}/track/${trackingToken}`;

  const links = await TrustedLink.find({
    user: user._id,
    status: 'approved',
    'permissions.receiveAlerts': true,
  }).populate('trusted', 'name email phone');

  const trustedUsers = links.map((l) => l.trusted).filter(Boolean);

  const alert = new Alert({
    user: user._id,
    status: 'active',
    triggerType,
    silent: Boolean(silent || triggerType === 'silent'),
    startTime: new Date(),
    trackingTokenHash: hashToken(trackingToken),
    trackingTokenExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    batteryLevel,
    lastLocation:
      lat !== undefined && lng !== undefined
        ? { lat, lng, accuracy, updatedAt: new Date() }
        : undefined,
    timeline: [
      {
        event: 'SOS_TRIGGERED',
        actor: user._id,
        actorName: user.name,
        details: `Triggered via ${triggerType}`,
      },
    ],
  });

  const notified = await notifyTrustedContacts({
    alert,
    user,
    contacts: trustedUsers,
    trackingUrl,
  });
  alert.notifiedContacts = notified;
  await alert.save();

  if (lat !== undefined && lng !== undefined) {
    await LocationPoint.create({
      alert: alert._id,
      user: user._id,
      lat,
      lng,
      accuracy,
      batteryLevel,
    });
  }

  const io = getIO();
  if (io) {
    const payload = {
      alertId: String(alert._id),
      user: { id: String(user._id), name: user.name, phone: user.phone },
      triggerType: alert.triggerType,
      silent: alert.silent,
      startTime: alert.startTime,
      lastLocation: alert.lastLocation,
      batteryLevel: alert.batteryLevel,
    };
    for (const contact of trustedUsers) {
      io.to(`user:${contact._id}`).emit('alert-started', payload);
    }
    io.to('admin').emit('alert-started', payload);
  }

  await logAudit({
    actorId: user._id,
    action: 'SOS_TRIGGERED',
    targetUserId: user._id,
    metadata: { alertId: String(alert._id), triggerType },
    req,
  });

  return {
    alert,
    trackingToken,
    trackingUrl,
    whatsappUrl: buildWhatsAppShareUrl({ userName: user.name, trackingUrl }),
    turnConfig: env.turn.url
      ? { urls: env.turn.url, username: env.turn.username, credential: env.turn.credential }
      : null,
  };
}

export async function triggerSos(req, res, next) {
  try {
    const { triggerType, silent, lat, lng, accuracy, batteryLevel } = req.body;
    const result = await createSosAlertForUser({
      user: req.user,
      triggerType: triggerType || 'button',
      silent: silent ?? req.user.silentSos,
      lat,
      lng,
      accuracy,
      batteryLevel,
      req,
    });
    return res.status(201).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function getActiveAlerts(req, res, next) {
  try {
    if (req.user.role === 'user') {
      const alert = await Alert.findOne({ user: req.user._id, status: 'active' }).sort({ startTime: -1 });
      return res.json({ success: true, alerts: alert ? [alert] : [] });
    }

    if (req.user.role === 'trusted') {
      const links = await TrustedLink.find({
        trusted: req.user._id,
        status: 'approved',
        'permissions.receiveAlerts': true,
      }).select('user');
      const userIds = links.map((l) => l.user);
      const alerts = await Alert.find({ user: { $in: userIds }, status: 'active' })
        .sort({ startTime: -1 })
        .populate('user', 'name phone email');
      return res.json({ success: true, alerts });
    }

    const alerts = await Alert.find({ status: 'active' })
      .sort({ startTime: -1 })
      .populate('user', 'name phone email');
    return res.json({ success: true, alerts });
  } catch (err) {
    next(err);
  }
}

export async function addLocation(req, res, next) {
  try {
    const { id } = req.params;
    const { lat, lng, accuracy, speed, batteryLevel } = req.body;

    const alert = await Alert.findOne({ _id: id, user: req.user._id, status: 'active' });
    if (!alert) {
      return res.status(404).json({ success: false, message: 'Active alert not found' });
    }

    const point = await LocationPoint.create({
      alert: alert._id,
      user: req.user._id,
      lat,
      lng,
      accuracy,
      speed,
      batteryLevel,
    });

    alert.lastLocation = { lat, lng, accuracy, updatedAt: point.timestamp };
    if (batteryLevel !== undefined) alert.batteryLevel = batteryLevel;
    await alert.save();

    const io = getIO();
    if (io) {
      io.to(`alert:${alert._id}`).to('admin').emit('location-update', {
        alertId: String(alert._id),
        lat,
        lng,
        accuracy,
        batteryLevel,
        timestamp: point.timestamp,
      });
    }

    return res.json({ success: true, point });
  } catch (err) {
    next(err);
  }
}

export async function markSafe(req, res, next) {
  try {
    const { id } = req.params;
    const alert = await Alert.findOne({ _id: id, user: req.user._id, status: 'active' });
    if (!alert) {
      return res.status(404).json({ success: false, message: 'Active alert not found' });
    }

    const now = new Date();
    alert.status = 'resolved';
    alert.endTime = now;
    alert.durationSeconds = Math.max(0, Math.round((now.getTime() - alert.startTime.getTime()) / 1000));
    alert.trackingTokenHash = undefined;
    alert.trackingTokenExpiresAt = now;
    alert.timeline.push({
      event: 'MARKED_SAFE',
      actor: req.user._id,
      actorName: req.user.name,
      details: 'User confirmed they are safe',
      timestamp: now,
    });
    await alert.save();

    const io = getIO();
    if (io) {
      const payload = { alertId: String(alert._id), endTime: now, durationSeconds: alert.durationSeconds };
      io.to(`alert:${alert._id}`).to('admin').emit('alert-ended', payload);
      for (const c of alert.notifiedContacts || []) {
        io.to(`user:${c.user}`).emit('alert-ended', payload);
      }
    }

    await logAudit({
      actorId: req.user._id,
      action: 'SOS_RESOLVED',
      targetUserId: req.user._id,
      metadata: { alertId: String(alert._id), durationSeconds: alert.durationSeconds },
      req,
    });

    return res.json({ success: true, alert });
  } catch (err) {
    next(err);
  }
}

export async function markResponded(req, res, next) {
  try {
    const { id } = req.params;
    const alert = await Alert.findById(id);
    if (!alert) {
      return res.status(404).json({ success: false, message: 'Alert not found' });
    }

    const link = await TrustedLink.findOne({
      user: alert.user,
      trusted: req.user._id,
      status: 'approved',
    });
    if (!link) {
      return res.status(403).json({ success: false, message: 'Not authorized for this alert' });
    }

    const now = new Date();
    const entry = alert.notifiedContacts.find((c) => String(c.user) === String(req.user._id));
    if (entry) {
      entry.respondedAt = now;
    } else {
      alert.notifiedContacts.push({
        user: req.user._id,
        name: req.user.name,
        channels: ['in_app'],
        respondedAt: now,
      });
    }

    alert.timeline.push({
      event: 'GUARDIAN_RESPONDED',
      actor: req.user._id,
      actorName: req.user.name,
      details: `${req.user.name} marked "I have responded"`,
      timestamp: now,
    });
    await alert.save();

    const io = getIO();
    if (io) {
      io.to(`alert:${alert._id}`).to(`user:${alert.user}`).to('admin').emit('alert-responded', {
        alertId: String(alert._id),
        guardianName: req.user.name,
        respondedAt: now,
      });
    }

    await logAudit({
      actorId: req.user._id,
      action: 'SOS_RESPONDED',
      targetUserId: alert.user,
      metadata: { alertId: String(alert._id) },
      req,
    });

    return res.json({ success: true, alert });
  } catch (err) {
    next(err);
  }
}

export async function listAlerts(req, res, next) {
  try {
    const { status, from, to, q } = req.query;
    const filter = {};

    if (req.user.role === 'user') {
      filter.user = req.user._id;
    } else if (req.user.role === 'trusted') {
      const links = await TrustedLink.find({
        trusted: req.user._id,
        status: 'approved',
      }).select('user');
      filter.user = { $in: links.map((l) => l.user) };
    }

    if (status && ['active', 'resolved', 'cancelled'].includes(status)) {
      filter.status = status;
    }
    if (from || to) {
      filter.startTime = {};
      if (from) filter.startTime.$gte = new Date(from);
      if (to) filter.startTime.$lte = new Date(to);
    }
    if (q) {
      filter.triggerType = { $regex: String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    }

    const alerts = await Alert.find(filter)
      .sort({ startTime: -1 })
      .limit(100)
      .populate('user', 'name phone email')
      .lean();

    return res.json({ success: true, alerts });
  } catch (err) {
    next(err);
  }
}

export async function getAlertDetail(req, res, next) {
  try {
    const { id } = req.params;
    const alert = await Alert.findById(id).populate('user', 'name phone email medicalInfo');
    if (!alert) {
      return res.status(404).json({ success: false, message: 'Alert not found' });
    }

    let canViewMedical = false;
    if (req.user.role === 'admin' || String(alert.user._id) === String(req.user._id)) {
      canViewMedical = true;
    } else if (req.user.role === 'trusted') {
      const link = await TrustedLink.findOne({
        user: alert.user._id,
        trusted: req.user._id,
        status: 'approved',
      });
      if (!link) {
        return res.status(403).json({ success: false, message: 'Access denied' });
      }
      canViewMedical = alert.status === 'active' && Boolean(link.permissions?.viewMedicalOnSos);
    } else {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    // Log watcher
    const alreadyWatched = alert.watchedBy.some((w) => String(w.viewerId) === String(req.user._id));
    if (!alreadyWatched && String(alert.user._id) !== String(req.user._id)) {
      alert.watchedBy.push({
        viewerId: req.user._id,
        viewerName: req.user.name,
        via: req.user.role === 'admin' ? 'admin' : 'dashboard',
      });
      await alert.save();
    }

    const [locations, evidence] = await Promise.all([
      LocationPoint.find({ alert: alert._id }).sort({ timestamp: 1 }).lean(),
      Evidence.find({ alert: alert._id }).sort({ timestamp: 1 }).lean(),
    ]);

    const userObj = {
      id: alert.user._id,
      name: alert.user.name,
      phone: alert.user.phone,
      email: alert.user.email,
    };
    if (canViewMedical) {
      userObj.medicalInfo = alert.user.getDecryptedMedicalInfo();
    }

    await logAudit({
      actorId: req.user._id,
      action: 'ALERT_VIEW',
      targetUserId: alert.user._id,
      metadata: { alertId: String(alert._id) },
      req,
    });

    const alertObj = alert.toObject();
    alertObj.user = userObj;

    return res.json({
      success: true,
      alert: alertObj,
      locations,
      evidence,
    });
  } catch (err) {
    next(err);
  }
}

export async function trackByToken(req, res, next) {
  try {
    const { token } = req.params;
    const alert = await Alert.findOne({
      trackingTokenHash: hashToken(token),
      status: 'active',
      trackingTokenExpiresAt: { $gt: new Date() },
    }).populate('user', 'name');

    if (!alert) {
      return res.status(404).json({
        success: false,
        message: 'Tracking link is invalid or has expired because the user is safe.',
      });
    }

    alert.watchedBy.push({
      viewerName: 'Public Tracking Link',
      via: 'tracking_link',
      watchedAt: new Date(),
    });
    await alert.save();

    const locations = await LocationPoint.find({ alert: alert._id })
      .sort({ timestamp: 1 })
      .select('lat lng accuracy timestamp')
      .lean();

    return res.json({
      success: true,
      tracking: {
        alertId: alert._id,
        userName: alert.user?.name || 'SafeHer User',
        status: alert.status,
        triggerType: alert.triggerType,
        startTime: alert.startTime,
        batteryLevel: alert.batteryLevel,
        lastLocation: alert.lastLocation,
        locations,
      },
    });
  } catch (err) {
    next(err);
  }
}
