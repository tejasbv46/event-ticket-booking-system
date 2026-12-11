import { EventItem, EventMutationPayload, SearchEventsParams } from '../types/models';
import { apiClient } from './client';

export async function listUpcomingEvents(): Promise<EventItem[]> {
  const { data } = await apiClient.get<{ events: EventItem[] }>('/events');
  return data.events;
}

export async function searchEvents(params: SearchEventsParams): Promise<EventItem[]> {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== '')
  );
  const { data } = await apiClient.get<{ events: EventItem[] }>('/events/search', {
    params: cleanParams,
  });
  return data.events;
}

export async function createEvent(payload: EventMutationPayload): Promise<EventItem> {
  const { data } = await apiClient.post<{ event: EventItem }>('/events', payload);
  return data.event;
}

export async function updateEvent(id: string, payload: Partial<EventMutationPayload>): Promise<EventItem> {
  const { data } = await apiClient.put<{ event: EventItem }>(`/events/${id}`, payload);
  return data.event;
}

export async function deleteEvent(id: string): Promise<void> {
  await apiClient.delete(`/events/${id}`);
}

export async function addEventSeats(id: string, seats: number): Promise<EventItem> {
  const { data } = await apiClient.post<{ event: EventItem }>(`/events/${id}/add-seats`, { seats });
  return data.event;
}
