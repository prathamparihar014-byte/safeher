import { TrustedLink } from '../models/TrustedLink.js';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { generatePairingCode, hashToken } from '../utils/crypto.js';
import { logAudit } from '../utils/audit.js';

const MAX_TRUSTED_CONTACTS = 5;
const PAIRING_CODE_TTL_MS = 15 * 60 * 1000; // 15 minutes

async function countActiveTrustedLinks(userId) {
  return TrustedLink.countDocuments({
    user: userId,
    status: { $in: ['approved', 'paused'] },
  });
}

export async function generateCode(req, res, next) {
  try {
    const activeCount = await countActiveTrustedLinks(req.user._id);
    if (activeCount >= MAX_TRUSTED_CONTACTS) {
      return res.status(400).json({
        success: false,
        message: `Maximum of ${MAX_TRUSTED_CONTACTS} trusted contacts reached. Remove one before adding another.`,
      });
    }

    const code = generatePairingCode();
    const expiresAt = new Date(Date.now() + PAIRING_CODE_TTL_MS);

    req.user.pairingCode = {
      codeHash: hashToken(code),
      expiresAt,
    };
    await req.user.save();

    await logAudit({
      actorId: req.user._id,
      action: 'PAIRING_CODE_GENERATE',
      targetUserId: req.user._id,
      req,
    });

    return res.json({
      success: true,
      code,
      expiresAt,
      qrPayload: `${env.clientUrl}/pair?code=${code}`,
    });
  } catch (err) {
    next(err);
  }
}

export async function inviteTrusted(req, res, next) {
  try {
    const { email, phone, nickname } = req.body;
    const activeCount = await countActiveTrustedLinks(req.user._id);
    if (activeCount >= MAX_TRUSTED_CONTACTS) {
      return res.status(400).json({
        success: false,
        message: `Maximum of ${MAX_TRUSTED_CONTACTS} trusted contacts reached`,
      });
    }

    const conditions = [];
    if (email) conditions.push({ email: email.toLowerCase() });
    if (phone) conditions.push({ phone });

    const trustedUser = await User.findOne({ $or: conditions });
    if (!trustedUser) {
      const code = generatePairingCode();
      const expiresAt = new Date(Date.now() + PAIRING_CODE_TTL_MS);
      req.user.pairingCode = { codeHash: hashToken(code), expiresAt };
      await req.user.save();

      return res.status(200).json({
        success: true,
        invited: false,
        message: 'No registered account found for that email/phone. Share this 6-digit pairing code so they can register and link.',
        code,
        expiresAt,
        qrPayload: `${env.clientUrl}/pair?code=${code}`,
      });
    }

    if (String(trustedUser._id) === String(req.user._id)) {
      return res.status(400).json({ success: false, message: 'You cannot add yourself as a trusted contact' });
    }

    const existing = await TrustedLink.findOne({ user: req.user._id, trusted: trustedUser._id });
    if (existing && ['approved', 'paused'].includes(existing.status)) {
      return res.status(409).json({ success: false, message: 'This person is already in your trusted circle' });
    }

    const link = existing || new TrustedLink({ user: req.user._id, trusted: trustedUser._id, initiatedBy: 'user' });
    link.status = 'pending';
    link.initiatedBy = 'user';
    if (nickname !== undefined) link.nickname = nickname;
    await link.save();

    await logAudit({
      actorId: req.user._id,
      action: 'PAIRING_INVITE',
      targetUserId: trustedUser._id,
      req,
    });

    return res.status(201).json({
      success: true,
      invited: true,
      link,
      message: 'Invitation sent. Waiting for your trusted contact to accept.',
    });
  } catch (err) {
    next(err);
  }
}

export async function redeemCode(req, res, next) {
  try {
    const { code, nickname } = req.body;
    const codeHash = hashToken(code);

    const targetUser = await User.findOne({
      'pairingCode.codeHash': codeHash,
      'pairingCode.expiresAt': { $gt: new Date() },
    }).select('+pairingCode.codeHash');

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'Invalid or expired pairing code',
      });
    }

    if (String(targetUser._id) === String(req.user._id)) {
      return res.status(400).json({ success: false, message: 'You cannot pair with yourself' });
    }

    const activeCount = await countActiveTrustedLinks(targetUser._id);
    if (activeCount >= MAX_TRUSTED_CONTACTS) {
      return res.status(400).json({
        success: false,
        message: 'This user already has the maximum number of trusted contacts',
      });
    }

    const existing = await TrustedLink.findOne({ user: targetUser._id, trusted: req.user._id });
    if (existing && ['approved', 'paused'].includes(existing.status)) {
      return res.status(409).json({ success: false, message: 'You are already linked with this user' });
    }

    const link = existing || new TrustedLink({ user: targetUser._id, trusted: req.user._id, initiatedBy: 'trusted' });
    link.status = 'pending';
    link.initiatedBy = 'trusted';
    if (nickname !== undefined) link.nickname = nickname;
    await link.save();

    // Invalidate code after redemption so it is single-use
    targetUser.pairingCode = undefined;
    await targetUser.save();

    await logAudit({
      actorId: req.user._id,
      action: 'PAIRING_REQUEST',
      targetUserId: targetUser._id,
      req,
    });

    return res.status(201).json({
      success: true,
      message: `Pairing request sent to ${targetUser.name}. Waiting for their approval.`,
      link: {
        id: link._id,
        status: link.status,
        user: { id: targetUser._id, name: targetUser.name },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listMyTrusted(req, res, next) {
  try {
    const links = await TrustedLink.find({
      user: req.user._id,
      status: { $in: ['pending', 'approved', 'paused'] },
    })
      .sort({ createdAt: -1 })
      .populate('trusted', 'name email phone role')
      .lean();

    return res.json({ success: true, links });
  } catch (err) {
    next(err);
  }
}

export async function listLinkedUsers(req, res, next) {
  try {
    const links = await TrustedLink.find({
      trusted: req.user._id,
      status: { $in: ['pending', 'approved', 'paused'] },
    })
      .sort({ createdAt: -1 })
      .populate('user', 'name email phone')
      .lean();

    return res.json({ success: true, links });
  } catch (err) {
    next(err);
  }
}

export async function respondToRequest(req, res, next) {
  try {
    const { linkId } = req.params;
    const { decision, nickname } = req.body;

    const link = await TrustedLink.findOne({ _id: linkId, user: req.user._id });
    if (!link) {
      return res.status(404).json({ success: false, message: 'Pairing request not found' });
    }
    if (link.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Request has already been processed' });
    }

    if (decision === 'approved') {
      const activeCount = await countActiveTrustedLinks(req.user._id);
      if (activeCount >= MAX_TRUSTED_CONTACTS) {
        return res.status(400).json({
          success: false,
          message: `Maximum of ${MAX_TRUSTED_CONTACTS} trusted contacts reached`,
        });
      }
      link.status = 'approved';
      link.approvedAt = new Date();
      if (nickname !== undefined) link.nickname = nickname;
    } else {
      link.status = 'rejected';
    }

    await link.save();

    await logAudit({
      actorId: req.user._id,
      action: decision === 'approved' ? 'PAIRING_APPROVE' : 'PAIRING_REJECT',
      targetUserId: link.trusted,
      req,
    });

    return res.json({ success: true, link });
  } catch (err) {
    next(err);
  }
}

export async function acceptInvite(req, res, next) {
  try {
    const { linkId } = req.params;
    const { decision } = req.body;

    const link = await TrustedLink.findOne({
      _id: linkId,
      trusted: req.user._id,
      initiatedBy: 'user',
    });

    if (!link) {
      return res.status(404).json({ success: false, message: 'Invitation not found' });
    }
    if (link.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Invitation already processed' });
    }

    if (decision === 'approved') {
      const activeCount = await countActiveTrustedLinks(link.user);
      if (activeCount >= MAX_TRUSTED_CONTACTS) {
        return res.status(400).json({
          success: false,
          message: 'User has reached the maximum number of trusted contacts',
        });
      }
      link.status = 'approved';
      link.approvedAt = new Date();
    } else {
      link.status = 'rejected';
    }

    await link.save();

    await logAudit({
      actorId: req.user._id,
      action: decision === 'approved' ? 'PAIRING_INVITE_ACCEPT' : 'PAIRING_INVITE_REJECT',
      targetUserId: link.user,
      req,
    });

    return res.json({ success: true, link });
  } catch (err) {
    next(err);
  }
}

export async function togglePause(req, res, next) {
  try {
    const { linkId } = req.params;
    const link = await TrustedLink.findOne({ _id: linkId, user: req.user._id });
    if (!link || !['approved', 'paused'].includes(link.status)) {
      return res.status(404).json({ success: false, message: 'Active trusted contact not found' });
    }

    link.status = link.status === 'approved' ? 'paused' : 'approved';
    await link.save();

    await logAudit({
      actorId: req.user._id,
      action: link.status === 'paused' ? 'PAIRING_PAUSE' : 'PAIRING_RESUME',
      targetUserId: link.trusted,
      req,
    });

    return res.json({ success: true, link });
  } catch (err) {
    next(err);
  }
}

export async function updatePermissions(req, res, next) {
  try {
    const { linkId } = req.params;
    const { nickname, permissions } = req.body;

    const link = await TrustedLink.findOne({ _id: linkId, user: req.user._id });
    if (!link) {
      return res.status(404).json({ success: false, message: 'Trusted link not found' });
    }

    if (nickname !== undefined) link.nickname = nickname;
    if (permissions) {
      link.permissions = {
        ...link.permissions.toObject?.() ?? link.permissions,
        ...permissions,
      };
    }

    await link.save();
    return res.json({ success: true, link });
  } catch (err) {
    next(err);
  }
}

export async function removeTrusted(req, res, next) {
  try {
    const { linkId } = req.params;
    const link = await TrustedLink.findOne({
      _id: linkId,
      $or: [{ user: req.user._id }, { trusted: req.user._id }],
    });

    if (!link) {
      return res.status(404).json({ success: false, message: 'Trusted link not found' });
    }

    await TrustedLink.deleteOne({ _id: link._id });

    await logAudit({
      actorId: req.user._id,
      action: 'PAIRING_REVOKE',
      targetUserId: String(link.user) === String(req.user._id) ? link.trusted : link.user,
      req,
    });

    return res.json({ success: true, message: 'Trusted contact removed' });
  } catch (err) {
    next(err);
  }
}
