import { Router } from 'express';
import * as ticketController from '../controllers/ticket.controller';
import { authenticate } from '../middleware/authenticate';
import { ticketReissueRateLimiter } from '../middleware/rateLimit';
import { validateParams } from '../middleware/validate';
import { ticketIdParamSchema } from '../schemas/ticket.schema';

const router = Router();

router.use(authenticate);

router.get('/me', ticketController.listMyTickets);
router.post(
  '/:id/reissue',
  validateParams(ticketIdParamSchema),
  ticketReissueRateLimiter,
  ticketController.reissueTicket
);

export { router as ticketRoutes };
