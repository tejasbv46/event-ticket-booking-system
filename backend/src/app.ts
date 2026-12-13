import cors from 'cors';
import express, { Request, Response } from 'express';
import helmet from 'helmet';
import { env, parseAllowedOrigins } from './config/env';
import { prisma } from './config/prisma';
import { errorHandler } from './middleware/errorHandler';
import { adminRoutes } from './routes/admin.routes';
import { authRoutes } from './routes/auth.routes';
import { bookingRoutes } from './routes/booking.routes';
import { eventRoutes } from './routes/event.routes';
import { paymentRoutes } from './routes/payment.routes';
import { ticketRoutes } from './routes/ticket.routes';

export interface CreateAppOptions {
  clientOrigin?: string;
}

export function createApp(options?: CreateAppOptions) {
  const app = express();
  const allowedOrigins = parseAllowedOrigins(options?.clientOrigin ?? env.CLIENT_ORIGIN);

  // Trust the first reverse-proxy hop (Render/Vercel/Nginx) so req.ip and rate limiters stay accurate.
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin(requestOrigin, callback) {
        if (!requestOrigin) {
          callback(null, true);
          return;
        }
        const normalizedOrigin = requestOrigin.trim().replace(/\/+$/, '');
        callback(null, allowedOrigins.includes(normalizedOrigin));
      },
      credentials: true,
    })
  );
  app.use(express.json());

  app.get('/api/health', async (_req: Request, res: Response) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.status(200).json({ status: 'ok', database: 'connected' });
    } catch {
      res.status(503).json({ status: 'error', database: 'disconnected' });
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/events', eventRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/tickets', ticketRoutes);
  app.use('/api/admin', adminRoutes);
  app.use(errorHandler);

  return app;
}
