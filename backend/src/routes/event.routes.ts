import { Router } from 'express';
import * as bookingController from '../controllers/booking.controller';
import * as eventController from '../controllers/event.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';
import { validateBody, validateParams, validateQuery } from '../middleware/validate';
import { bookTicketsSchema } from '../schemas/booking.schema';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  searchEventsSchema,
  updateEventSchema,
} from '../schemas/event.schema';

const router = Router();

router.use(authenticate);

router.get('/', eventController.list);
router.get('/search', validateQuery(searchEventsSchema), eventController.search);
router.post('/', authorize('ADMIN'), validateBody(createEventSchema), eventController.create);
router.put(
  '/:id',
  authorize('ADMIN'),
  validateParams(eventIdParamSchema),
  validateBody(updateEventSchema),
  eventController.update
);
router.delete(
  '/:id',
  authorize('ADMIN'),
  validateParams(eventIdParamSchema),
  eventController.remove
);
router.post(
  '/:id/add-seats',
  authorize('ADMIN'),
  validateParams(eventIdParamSchema),
  validateBody(addSeatsSchema),
  eventController.addSeats
);
router.post(
  '/:id/book',
  validateParams(eventIdParamSchema),
  validateBody(bookTicketsSchema),
  bookingController.bookTickets
);

export { router as eventRoutes };
