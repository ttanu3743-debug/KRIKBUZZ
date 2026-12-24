import { io } from 'socket.io-client';

const SOCKET_ORIGIN = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function createMatchSocket(matchId = 'demo', since = 0) {
  return io(SOCKET_ORIGIN || undefined, {
    path: '/ws',
    query: { matchId, since: String(since) },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
  });
}
