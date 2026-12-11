import { NextFunction, Request, Response } from 'express';
import { SearchEventsQuery } from '../schemas/event.schema';
import * as eventService from '../services/event.service';

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const event = await eventService.createEvent(req.body);
    res.status(201).json({ event });
  } catch (err) {
    next(err);
  }
}

export async function list(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const events = await eventService.listUpcomingEvents();
    res.status(200).json({ events });
  } catch (err) {
    next(err);
  }
}

export async function search(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const events = await eventService.searchEvents((req.validatedQuery ?? {}) as SearchEventsQuery);
    res.status(200).json({ events });
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const event = await eventService.updateEvent(req.params.id as string, req.body);
    res.status(200).json({ event });
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await eventService.deleteEvent(req.params.id as string);
    res.status(200).json({ message: 'Event deleted successfully' });
  } catch (err) {
    next(err);
  }
}

export async function addSeats(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const event = await eventService.addSeatsToEvent(req.params.id as string, req.body.seats);
    res.status(200).json({ event });
  } catch (err) {
    next(err);
  }
}
