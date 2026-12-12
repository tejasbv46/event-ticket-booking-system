import axios from 'axios';
import {
  ConfirmPaymentResponse,
  CreatePaymentAttemptPayload,
  PaymentAttemptItem,
} from '../types/models';
import { apiClient } from './client';

export async function createPaymentAttempt(
  payload: CreatePaymentAttemptPayload
): Promise<PaymentAttemptItem> {
  const { data } = await apiClient.post<{ payment: PaymentAttemptItem }>(
    '/payments/attempts',
    payload
  );
  return data.payment;
}

export async function confirmMockPayment(
  paymentId: string,
  scenario?: 'AUTO' | 'DECLINE'
): Promise<ConfirmPaymentResponse> {
  try {
    const { data } = await apiClient.post<ConfirmPaymentResponse>(
      `/payments/${paymentId}/confirm`,
      scenario ? { scenario } : {}
    );
    return data;
  } catch (err) {
    if (axios.isAxiosError(err) && err.response && (err.response.status === 402 || err.response.status === 409)) {
      const payload = err.response.data as Partial<ConfirmPaymentResponse> | undefined;
      if (payload?.payment) {
        return { payment: payload.payment };
      }
    }
    throw err;
  }
}

export async function getMyPayments(): Promise<PaymentAttemptItem[]> {
  const { data } = await apiClient.get<{ payments: PaymentAttemptItem[] }>('/payments/me');
  return data.payments;
}

export async function getPaymentById(paymentId: string): Promise<PaymentAttemptItem> {
  const { data } = await apiClient.get<{ payment: PaymentAttemptItem }>(`/payments/${paymentId}`);
  return data.payment;
}
