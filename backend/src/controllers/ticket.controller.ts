import { NextFunction, Request, Response } from 'express';
import { TicketHistoryQuery } from '../schemas/ticket.schema';
import * as ticketService from '../services/ticket.service';

export async function listMyTickets(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const tickets = await ticketService.getMyTickets(req.user!.id);
    res.status(200).json({ tickets });
  } catch (err) {
    next(err);
  }
}

export async function reissueTicket(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const ticket = await ticketService.reissueUserTicketToken(
      req.user!.id,
      req.params.id as string
    );
    res.status(200).json({ ticket });
  } catch (err) {
    next(err);
  }
}

export async function verifyAdminTicket(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await ticketService.verifyAdminTicket(req.user!.id, req.body.token);
    res.status(result.httpStatus).json(result.body);
  } catch (err) {
    next(err);
  }
}

export async function getAdminTicketHistory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = (req.validatedQuery ?? {}) as TicketHistoryQuery;
    const history = await ticketService.getTicketVerificationHistory(query);
    res.status(200).json({ history });
  } catch (err) {
    next(err);
  }
}
