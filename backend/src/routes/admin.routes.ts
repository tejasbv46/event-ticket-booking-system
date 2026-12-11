import { Router } from 'express';
import * as analyticsController from '../controllers/analytics.controller';
import * as ticketController from '../controllers/ticket.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';
import { validateBody, validateQuery } from '../middleware/validate';
import { analyticsDateRangeSchema, revenueAnalyticsQuerySchema } from '../schemas/analytics.schema';
import { ticketHistoryQuerySchema, verifyTicketSchema } from '../schemas/ticket.schema';

const router = Router();

router.use(authenticate, authorize('ADMIN'));

router.get(
  '/analytics/overview',
  validateQuery(analyticsDateRangeSchema),
  analyticsController.getOverview
);
router.get(
  '/analytics/revenue',
  validateQuery(revenueAnalyticsQuerySchema),
  analyticsController.getRevenue
);
router.get(
  '/analytics/events',
  validateQuery(analyticsDateRangeSchema),
  analyticsController.getEvents
);
router.get(
  '/analytics/bookings',
  validateQuery(analyticsDateRangeSchema),
  analyticsController.getBookings
);

router.post(
  '/tickets/verify',
  validateBody(verifyTicketSchema),
  ticketController.verifyAdminTicket
);

router.get(
  '/tickets/history',
  validateQuery(ticketHistoryQuerySchema),
  ticketController.getAdminTicketHistory
);

export { router as adminRoutes };
