import axios from 'axios';
import {
  DigitalTicketItem,
  ReissuedTicketItem,
  TicketHistoryItem,
  TicketStatus,
  TicketVerificationResponse,
} from '../types/models';
import { apiClient } from './client';

export async function getMyTickets(): Promise<DigitalTicketItem[]> {
  const { data } = await apiClient.get<{ tickets: DigitalTicketItem[] }>('/tickets/me');
  return data.tickets;
}

export async function reissueTicketToken(ticketId: string): Promise<ReissuedTicketItem> {
  const { data } = await apiClient.post<{ ticket: ReissuedTicketItem }>(
    `/tickets/${ticketId}/reissue`
  );
  return data.ticket;
}

export async function verifyTicketToken(token: string): Promise<TicketVerificationResponse> {
  try {
    const { data } = await apiClient.post<TicketVerificationResponse>('/admin/tickets/verify', {
      token,
    });
    return data;
  } catch (err) {
    if (axios.isAxiosError(err) && err.response && err.response.status < 500) {
      const payload = err.response.data as Partial<TicketVerificationResponse> | undefined;
      if (payload?.status && payload?.message) {
        return payload as TicketVerificationResponse;
      }
      if (payload?.message) {
        return { status: 'INVALID', message: payload.message };
      }
    }
    throw err;
  }
}

export async function getTicketVerificationHistory(params?: {
  eventId?: string;
  status?: TicketStatus;
}): Promise<TicketHistoryItem[]> {
  const cleanParams = params
    ? Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ''))
    : {};
  const { data } = await apiClient.get<{ history: TicketHistoryItem[] }>('/admin/tickets/history', {
    params: cleanParams,
  });
  return data.history;
}
