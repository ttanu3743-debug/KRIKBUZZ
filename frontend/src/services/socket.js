import { io } from 'socket.io-client';

const SOCKET_ORIGIN = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function createMatchSocket(matchId = 'demo', since = 0) {
  return io(SOCKET_ORIGIN || undefined, {
    path: '/ws',
    query: { matchId, since: String(since) },
    transports: ['polling', 'websocket'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    timeout: 10000,
  });
}
