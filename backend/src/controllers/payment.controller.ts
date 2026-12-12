import { NextFunction, Request, Response } from 'express';
import * as paymentService from '../services/payment.service';

export async function createAttempt(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await paymentService.createPaymentAttempt(req.user!.id, req.body);
    res.status(result.created ? 201 : 200).json({ payment: result.payment });
  } catch (err) {
    next(err);
  }
}

export async function confirmAttempt(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await paymentService.confirmMockPayment(
      req.user!.id,
      req.params.id as string,
      req.body?.scenario
    );
    res.status(result.httpStatus).json({
      payment: result.payment,
      ...(result.booking ? { booking: result.booking } : {}),
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyPayments(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const payments = await paymentService.getMyPayments(req.user!.id);
    res.status(200).json({ payments });
  } catch (err) {
    next(err);
  }
}

export async function getPaymentDetails(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const payment = await paymentService.getPaymentById(req.user!.id, req.params.id as string);
    res.status(200).json({ payment });
  } catch (err) {
    next(err);
  }
}
