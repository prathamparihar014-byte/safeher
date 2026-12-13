import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { sanitizeRequest } from './middleware/sanitize.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import { getUploadsDir } from './services/storage.service.js';
import authRoutes from './routes/auth.routes.js';
import usersRoutes from './routes/users.routes.js';
import trustedRoutes from './routes/trusted.routes.js';
import alertsRoutes from './routes/alerts.routes.js';
import evidenceRoutes from './routes/evidence.routes.js';
import journeysRoutes from './routes/journeys.routes.js';
import safetyRoutes from './routes/safety.routes.js';
import adminRoutes from './routes/admin.routes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  const allowedOrigins = new Set([
    'http://localhost',
    'https://localhost',
    'capacitor://localhost',
    ...String(env.clientUrl || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  ]);

  app.use(
    cors({
      origin: env.isProd
        ? (origin, cb) => {
            if (!origin || allowedOrigins.has(origin) || /^https:\/\/[a-z0-9-]+\.netlify\.app$/i.test(origin)) {
              return cb(null, true);
            }
            return cb(null, false);
          }
        : true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(sanitizeRequest);
  app.use('/api', apiLimiter);

  app.use('/uploads', express.static(getUploadsDir()));

  app.get('/api/health', (_req, res) => {
    res.json({ success: true, status: 'ok', service: 'safeher-api' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/trusted', trustedRoutes);
  app.use('/api/alerts', alertsRoutes);
  app.use('/api/evidence', evidenceRoutes);
  app.use('/api/journeys', journeysRoutes);
  app.use('/api', safetyRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
