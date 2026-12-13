import { Alert } from '../models/Alert.js';
import { User } from '../models/User.js';
import { TrustedLink } from '../models/TrustedLink.js';
import { Report } from '../models/Report.js';
import { Place } from '../models/Place.js';
import { AuditLog } from '../models/AuditLog.js';
import { logAudit } from '../utils/audit.js';

export async function getAdminDashboard(_req, res, next) {
  try {
    const [activeAlerts, totalUsers, pendingReports, totalPlaces] = await Promise.all([
      Alert.find({ status: 'active' }).sort({ startTime: -1 }).populate('user', 'name phone email').lean(),
      User.countDocuments({ role: { $ne: 'admin' } }),
      Report.countDocuments({ status: 'pending' }),
      Place.countDocuments(),
    ]);

    return res.json({
      success: true,
      stats: {
        activeAlertsCount: activeAlerts.length,
        totalUsers,
        pendingReports,
        totalPlaces,
      },
      activeAlerts,
    });
  } catch (err) {
    next(err);
  }
}

export async function getAnalytics(_req, res, next) {
  try {
    const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

    const [alertsByDay, triggerBreakdown, resolvedAlerts, hotspots] = await Promise.all([
      Alert.aggregate([
        { $match: { startTime: { $gte: fourteenDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$startTime' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Alert.aggregate([
        { $group: { _id: '$triggerType', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Alert.find({ status: 'resolved', durationSeconds: { $gt: 0 } })
        .select('durationSeconds notifiedContacts startTime')
        .lean(),
      Report.find({ status: 'verified' }).select('location category severity').lean(),
    ]);

    let totalResponseMs = 0;
    let responseSamples = 0;
    for (const a of resolvedAlerts) {
      for (const c of a.notifiedContacts || []) {
        if (c.respondedAt) {
          totalResponseMs += new Date(c.respondedAt).getTime() - new Date(a.startTime).getTime();
          responseSamples += 1;
        }
      }
    }

    const avgResponseSeconds =
      responseSamples > 0 ? Math.round(totalResponseMs / responseSamples / 1000) : 0;

    return res.json({
      success: true,
      analytics: {
        alertsByDay,
        triggerBreakdown,
        avgResponseSeconds,
        hotspots,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listUsers(_req, res, next) {
  try {
    const users = await User.find().sort({ createdAt: -1 }).limit(200).lean();
    return res.json({
      success: true,
      users: users.map((u) => ({
        id: u._id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        role: u.role,
        isBlocked: u.isBlocked,
        createdAt: u.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

export async function toggleBlockUser(req, res, next) {
  try {
    const { userId } = req.params;
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    if (user.role === 'admin') {
      return res.status(400).json({ success: false, message: 'Cannot block an admin' });
    }
    user.isBlocked = !user.isBlocked;
    await user.save();

    await logAudit({
      actorId: req.user._id,
      action: user.isBlocked ? 'ADMIN_BLOCK_USER' : 'ADMIN_UNBLOCK_USER',
      targetUserId: user._id,
      req,
    });

    return res.json({ success: true, isBlocked: user.isBlocked });
  } catch (err) {
    next(err);
  }
}

export async function listAllReports(_req, res, next) {
  try {
    const reports = await Report.find().sort({ createdAt: -1 }).limit(200).lean();
    return res.json({ success: true, reports });
  } catch (err) {
    next(err);
  }
}

export async function verifyReport(req, res, next) {
  try {
    const { reportId } = req.params;
    const { status } = req.body;
    if (!['verified', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be verified or rejected' });
    }
    const report = await Report.findByIdAndUpdate(
      reportId,
      { status, verifiedBy: req.user._id },
      { new: true }
    );
    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found' });
    }
    return res.json({ success: true, report });
  } catch (err) {
    next(err);
  }
}

export async function createPlace(req, res, next) {
  try {
    const { name, type, phone, address, lat, lng, open24x7 } = req.body;
    const numLat = Number(lat);
    const numLng = Number(lng);
    if (!name || !type || Number.isNaN(numLat) || Number.isNaN(numLng)) {
      return res.status(400).json({ success: false, message: 'Name, type, and valid coordinates are required' });
    }
    const place = await Place.create({
      name,
      type,
      phone,
      address,
      lat: Number(lat),
      lng: Number(lng),
      open24x7: open24x7 !== false,
      verified: true,
      addedBy: req.user._id,
    });
    return res.status(201).json({ success: true, place });
  } catch (err) {
    next(err);
  }
}

export async function deletePlace(req, res, next) {
  try {
    const { placeId } = req.params;
    await Place.deleteOne({ _id: placeId });
    return res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function listAllTrustedLinks(_req, res, next) {
  try {
    const links = await TrustedLink.find()
      .sort({ createdAt: -1 })
      .limit(200)
      .populate('user', 'name email')
      .populate('trusted', 'name email')
      .lean();
    return res.json({ success: true, links });
  } catch (err) {
    next(err);
  }
}

export async function listAuditLogs(_req, res, next) {
  try {
    const logs = await AuditLog.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('actor', 'name role')
      .lean();
    return res.json({ success: true, logs });
  } catch (err) {
    next(err);
  }
}
