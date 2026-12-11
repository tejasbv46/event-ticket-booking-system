import { NextFunction, Request, Response } from 'express';
import * as bookingService from '../services/booking.service';

export async function bookTickets(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const booking = await bookingService.bookEventTickets(
      req.user!.id,
      req.params.id as string,
      req.body.tickets
    );
    res.status(201).json({ booking });
  } catch (err) {
    next(err);
  }
}

export async function getMyBookings(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const bookings = await bookingService.getUserBookings(req.user!.id);
    res.status(200).json({ bookings });
  } catch (err) {
    next(err);
  }
}

export async function cancelBooking(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const booking = await bookingService.cancelUserBooking(req.user!.id, req.params.id as string);
    res.status(200).json({ booking });
  } catch (err) {
    next(err);
  }
}
