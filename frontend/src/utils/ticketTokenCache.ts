import { IssuedTicketItem } from '../types/models';

const STORAGE_KEY = 'stagepass_ticket_tokens';

function readTokenMap(): Record<string, string> {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writeTokenMap(map: Record<string, string>): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function saveIssuedTicketTokens(tickets?: IssuedTicketItem[]): void {
  if (!tickets || tickets.length === 0) return;
  const map = readTokenMap();
  for (const ticket of tickets) {
    if (ticket.qrToken) {
      map[ticket.id] = ticket.qrToken;
    }
  }
  writeTokenMap(map);
}

export function saveTicketToken(ticketId: string, qrToken: string): void {
  const map = readTokenMap();
  map[ticketId] = qrToken;
  writeTokenMap(map);
}

export function getCachedTicketToken(ticketId: string): string | null {
  const map = readTokenMap();
  return map[ticketId] ?? null;
}

export function clearTicketTokenCache(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
