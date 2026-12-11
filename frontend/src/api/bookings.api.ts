import { BookingItem } from '../types/models';
import { apiClient } from './client';

export async function bookEventTickets(eventId: string, tickets: number): Promise<BookingItem> {
  const { data } = await apiClient.post<{ booking: BookingItem }>(`/events/${eventId}/book`, { tickets });
  return data.booking;
}

export async function getMyBookings(): Promise<BookingItem[]> {
  const { data } = await apiClient.get<{ bookings: BookingItem[] }>('/bookings/me');
  return data.bookings;
}

export async function cancelBooking(bookingId: string): Promise<BookingItem> {
  const { data } = await apiClient.post<{ booking: BookingItem }>(`/bookings/${bookingId}/cancel`);
  return data.booking;
}
