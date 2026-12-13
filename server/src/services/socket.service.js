import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { verifyAccessToken } from '../utils/jwt.js';
import { hashToken } from '../utils/crypto.js';
import { Alert } from '../models/Alert.js';

let ioInstance = null;

function parseCookies(cookieHeader = '') {
  if (!cookieHeader) return {};
  return Object.fromEntries(
    cookieHeader.split(';').map((part) => {
      const idx = part.indexOf('=');
      if (idx === -1) return [part.trim(), ''];
      return [part.slice(0, idx).trim(), decodeURIComponent(part.slice(idx + 1).trim())];
    })
  );
}

export function initSocket(httpServer) {
  const allowedOrigins = new Set([
    'http://localhost',
    'https://localhost',
    'capacitor://localhost',
    ...String(env.clientUrl || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  ]);

  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.isProd
        ? (origin, cb) => {
            if (!origin || allowedOrigins.has(origin) || /^https:\/\/[a-z0-9-]+\.netlify\.app$/i.test(origin)) {
              return cb(null, true);
            }
            return cb(null, false);
          }
        : true,
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers?.cookie || '');
      const token = cookies.accessToken || socket.handshake.auth?.token;
      const trackingToken = socket.handshake.auth?.trackingToken;

      if (token) {
        const decoded = verifyAccessToken(token);
        socket.userId = decoded.sub;
        socket.userRole = decoded.role;
        return next();
      }

      if (trackingToken) {
        const alert = await Alert.findOne({
          trackingTokenHash: hashToken(trackingToken),
          status: 'active',
          trackingTokenExpiresAt: { $gt: new Date() },
        });
        if (alert) {
          socket.trackingAlertId = String(alert._id);
          socket.userRole = 'public_tracker';
          return next();
        }
      }

      return next(new Error('Unauthorized socket connection'));
    } catch {
      return next(new Error('Invalid socket session'));
    }
  });

  ioInstance.on('connection', (socket) => {
    if (socket.userId) {
      socket.join(`user:${socket.userId}`);
      if (socket.userRole === 'admin') {
        socket.join('admin');
      }
    }
    if (socket.trackingAlertId) {
      socket.join(`alert:${socket.trackingAlertId}`);
    }

    socket.on('join-room', ({ alertId }) => {
      if (!alertId) return;
      if (socket.trackingAlertId && socket.trackingAlertId !== String(alertId)) return;
      socket.join(`alert:${alertId}`);
    });

    socket.on('location-update', ({ alertId, lat, lng, accuracy, batteryLevel }) => {
      if (!alertId || !socket.userId) return;
      ioInstance.to(`alert:${alertId}`).to('admin').emit('location-update', {
        alertId,
        lat,
        lng,
        accuracy,
        batteryLevel,
        timestamp: new Date().toISOString(),
      });
    });

    socket.on('webrtc-request-offer', ({ alertId }) => {
      if (!alertId || !socket.userId) return;
      socket.to(`alert:${alertId}`).emit('webrtc-request-offer', {
        alertId,
        fromUserId: socket.userId,
      });
    });

    socket.on('webrtc-flip-camera', ({ alertId }) => {
      if (!alertId || !socket.userId) return;
      socket.to(`alert:${alertId}`).emit('webrtc-flip-camera', {
        alertId,
        fromUserId: socket.userId,
      });
    });

    socket.on('webrtc-save-photo', ({ alertId }) => {
      if (!alertId || !socket.userId) return;
      socket.to(`alert:${alertId}`).emit('webrtc-save-photo', {
        alertId,
        fromUserId: socket.userId,
      });
    });

    socket.on('webrtc-offer', ({ alertId, offer, toUserId }) => {
      if (!alertId || !offer) return;
      if (toUserId) {
        ioInstance.to(`user:${toUserId}`).emit('webrtc-offer', {
          alertId,
          offer,
          fromUserId: socket.userId,
        });
      } else {
        socket.to(`alert:${alertId}`).emit('webrtc-offer', {
          alertId,
          offer,
          fromUserId: socket.userId,
        });
      }
    });

    socket.on('webrtc-answer', ({ alertId, answer, toUserId }) => {
      if (!alertId || !answer) return;
      if (toUserId) {
        ioInstance.to(`user:${toUserId}`).emit('webrtc-answer', {
          alertId,
          answer,
          fromUserId: socket.userId,
        });
      } else {
        socket.to(`alert:${alertId}`).emit('webrtc-answer', {
          alertId,
          answer,
          fromUserId: socket.userId,
        });
      }
    });

    socket.on('webrtc-ice', ({ alertId, candidate, toUserId }) => {
      if (!alertId || !candidate) return;
      if (toUserId) {
        ioInstance.to(`user:${toUserId}`).emit('webrtc-ice', {
          alertId,
          candidate,
          fromUserId: socket.userId,
        });
      } else {
        socket.to(`alert:${alertId}`).emit('webrtc-ice', {
          alertId,
          candidate,
          fromUserId: socket.userId,
        });
      }
    });
  });

  return ioInstance;
}

export function getIO() {
  return ioInstance;
}
