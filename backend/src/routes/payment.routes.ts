import { Router } from 'express';
import * as paymentController from '../controllers/payment.controller';
import { authenticate } from '../middleware/authenticate';
import { paymentRateLimiter } from '../middleware/rateLimit';
import { validateBody, validateParams } from '../middleware/validate';
import {
  confirmPaymentSchema,
  createPaymentAttemptSchema,
  paymentIdParamSchema,
} from '../schemas/payment.schema';

const router = Router();

router.use(authenticate);
router.use(paymentRateLimiter);

router.get('/me', paymentController.getMyPayments);
router.post(
  '/attempts',
  validateBody(createPaymentAttemptSchema),
  paymentController.createAttempt
);
router.get(
  '/:id',
  validateParams(paymentIdParamSchema),
  paymentController.getPaymentDetails
);
router.post(
  '/:id/confirm',
  validateParams(paymentIdParamSchema),
  validateBody(confirmPaymentSchema),
  paymentController.confirmAttempt
);

export { router as paymentRoutes };
