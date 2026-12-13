import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  setAuthCookies,
  clearAuthCookies,
} from '../utils/jwt.js';
import { hashToken } from '../utils/crypto.js';
import { logAudit } from '../utils/audit.js';

const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function register(req, res, next) {
  try {
    const { name, email, phone, password, role } = req.body;

    const existingConditions = [];
    if (email) existingConditions.push({ email: email.toLowerCase() });
    if (phone) existingConditions.push({ phone });

    if (existingConditions.length > 0) {
      const existing = await User.findOne({ $or: existingConditions });
      if (existing) {
        return res.status(409).json({
          success: false,
          message: 'An account with this email or phone already exists',
        });
      }
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = new User({
      name,
      email: email ? email.toLowerCase() : undefined,
      phone: phone || undefined,
      passwordHash,
      role: role === 'trusted' ? 'trusted' : 'user',
    });

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);

    user.refreshTokens.push({
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    });

    await user.save();
    setAuthCookies(res, accessToken, refreshToken);

    await logAudit({
      actorId: user._id,
      action: 'AUTH_REGISTER',
      targetUserId: user._id,
      metadata: { role: user.role },
      req,
    });

    return res.status(201).json({
      success: true,
      accessToken,
      refreshToken,
      user: user.toSafeProfile({ includeMedical: true }),
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { identifier, password } = req.body;
    const normalized = identifier.includes('@') ? identifier.toLowerCase() : identifier;

    const user = await User.findOne({
      $or: [{ email: normalized }, { phone: normalized }],
    }).select('+passwordHash +refreshTokens');

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    if (user.isBlocked) {
      return res.status(403).json({ success: false, message: 'Account has been blocked' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);

    const now = new Date();
    user.refreshTokens = user.refreshTokens
      .filter((rt) => rt.expiresAt > now)
      .slice(-4);
    user.refreshTokens.push({
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    });

    await user.save();
    setAuthCookies(res, accessToken, refreshToken);

    await logAudit({
      actorId: user._id,
      action: 'AUTH_LOGIN',
      targetUserId: user._id,
      req,
    });

    return res.json({
      success: true,
      accessToken,
      refreshToken,
      user: user.toSafeProfile({ includeMedical: true }),
    });
  } catch (err) {
    next(err);
  }
}

export async function refresh(req, res) {
  try {
    const token = req.cookies?.refreshToken || req.body?.refreshToken;
    if (!token) {
      return res.status(401).json({ success: false, message: 'Refresh token missing' });
    }

    const decoded = verifyRefreshToken(token);
    const tokenHash = hashToken(token);

    const user = await User.findById(decoded.sub).select('+refreshTokens');
    if (!user || user.isBlocked) {
      clearAuthCookies(res);
      return res.status(401).json({ success: false, message: 'Invalid session' });
    }

    const stored = user.refreshTokens.find(
      (rt) => rt.tokenHash === tokenHash && rt.expiresAt > new Date()
    );
    if (!stored) {
      clearAuthCookies(res);
      return res.status(401).json({ success: false, message: 'Refresh token revoked or expired' });
    }

    const newAccessToken = signAccessToken(user);
    const newRefreshToken = signRefreshToken(user);

    user.refreshTokens = user.refreshTokens.filter(
      (rt) => rt.tokenHash !== tokenHash && rt.expiresAt > new Date()
    );
    user.refreshTokens.push({
      tokenHash: hashToken(newRefreshToken),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    });

    await user.save();
    setAuthCookies(res, newAccessToken, newRefreshToken);

    return res.json({
      success: true,
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      user: user.toSafeProfile({ includeMedical: true }),
    });
  } catch {
    clearAuthCookies(res);
    return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
  }
}

export async function logout(req, res, next) {
  try {
    const token = req.cookies?.refreshToken || req.body?.refreshToken;
    if (token) {
      const tokenHash = hashToken(token);
      await User.updateOne(
        { 'refreshTokens.tokenHash': tokenHash },
        { $pull: { refreshTokens: { tokenHash } } }
      );
    }
    clearAuthCookies(res);

    if (req.user) {
      await logAudit({
        actorId: req.user._id,
        action: 'AUTH_LOGOUT',
        targetUserId: req.user._id,
        req,
      });
    }

    return res.json({ success: true, message: 'Logged out' });
  } catch (err) {
    next(err);
  }
}

export async function me(req, res) {
  return res.json({
    success: true,
    user: req.user.toSafeProfile({ includeMedical: true }),
  });
}

export async function session(req, res) {
  try {
    let token = req.cookies?.accessToken;
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.slice(7);
    }
    if (!token) {
      return res.json({ success: true, authenticated: false, user: null });
    }
    const { verifyAccessToken } = await import('../utils/jwt.js');
    const decoded = verifyAccessToken(token);
    const user = await User.findById(decoded.sub);
    if (!user || user.isBlocked) {
      return res.json({ success: true, authenticated: false, user: null });
    }
    return res.json({
      success: true,
      authenticated: true,
      user: user.toSafeProfile({ includeMedical: true }),
    });
  } catch {
    return res.json({ success: true, authenticated: false, user: null });
  }
}
