import { NextFunction, Request, Response } from 'express';
import { AnalyticsDateRangeQuery, RevenueAnalyticsQuery } from '../schemas/analytics.schema';
import * as analyticsService from '../services/analytics.service';

export async function getOverview(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const query = (req.validatedQuery ?? {}) as AnalyticsDateRangeQuery;
    const overview = await analyticsService.getAnalyticsOverview(query);
    res.status(200).json({ overview });
  } catch (err) {
    next(err);
  }
}

export async function getRevenue(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const query = req.validatedQuery as RevenueAnalyticsQuery;
    const result = await analyticsService.getRevenueAnalytics(query);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function getEvents(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const query = (req.validatedQuery ?? {}) as AnalyticsDateRangeQuery;
    const result = await analyticsService.getEventAnalytics(query);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function getBookings(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const query = (req.validatedQuery ?? {}) as AnalyticsDateRangeQuery;
    const bookings = await analyticsService.getBookingAnalytics(query);
    res.status(200).json({ bookings });
  } catch (err) {
    next(err);
  }
}
