import { Router } from 'express';
import * as bookingController from '../controllers/booking.controller';
import { authenticate } from '../middleware/authenticate';
import { validateParams } from '../middleware/validate';
import { bookingIdParamSchema } from '../schemas/booking.schema';

const router = Router();

router.use(authenticate);

router.get('/me', bookingController.getMyBookings);
router.post('/:id/cancel', validateParams(bookingIdParamSchema), bookingController.cancelBooking);

export { router as bookingRoutes };
