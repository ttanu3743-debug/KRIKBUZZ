import { Server } from 'socket.io';
import { isDbConnected } from '../config/db.js';
import { env } from '../config/env.js';
import { Ball } from '../models/Ball.js';

let ioInstance = null;

export const getRoomName = (matchId) => `match:${matchId}`;

export const initSocket = (httpServer) => {
  const allowedOrigins = env.clientOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  ioInstance = new Server(httpServer, {
    path: '/ws',
    cors: {
      origin: allowedOrigins,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  ioInstance.on('connection', async (socket) => {
    const matchId =
      typeof socket.handshake.query.matchId === 'string' &&
      socket.handshake.query.matchId.trim()
        ? socket.handshake.query.matchId.trim()
        : env.demoMatchId;

    const rawSince = Number.parseInt(String(socket.handshake.query.since ?? '0'), 10);
    const since = Number.isNaN(rawSince) || rawSince < 0 ? 0 : rawSince;

    socket.join(getRoomName(matchId));

    // Replay missed balls in ascending seq order before live deliveries continue.
    if (isDbConnected() && since >= 0) {
      try {
        const missedBalls = await Ball.find({
          matchId,
          seq: { $gt: since },
        })
          .sort({ seq: 1 })
          .limit(200);

        for (const ball of missedBalls) {
          socket.emit('ball', ball.toEventJSON());
        }
      } catch (err) {
        console.error('[Socket.IO] Missed-ball replay error:', err.message);
      }
    }

    socket.on('joinMatch', (nextMatchId) => {
      if (typeof nextMatchId !== 'string' || !nextMatchId.trim()) return;
      socket.join(getRoomName(nextMatchId.trim()));
    });
  });

  return ioInstance;
};

export const broadcastBallEvent = (matchId, ballEvent, matchSnapshot) => {
  if (!ioInstance) return;
  ioInstance.to(getRoomName(matchId)).emit('ball', {
    ...ballEvent,
    match: matchSnapshot,
  });
};

export const broadcastCommentaryUpdate = (matchId, payload) => {
  if (!ioInstance) return;
  ioInstance.to(getRoomName(matchId)).emit('commentary', {
    type: 'commentary',
    matchId,
    ...payload,
  });
};

export const broadcastChatMessage = (matchId, message) => {
  if (!ioInstance) return;
  ioInstance.to(getRoomName(matchId)).emit('chat', {
    type: 'chat',
    matchId,
    message,
  });
};

export const broadcastPredictionSettled = (matchId, payload) => {
  if (!ioInstance) return;
  ioInstance.to(getRoomName(matchId)).emit('prediction_settled', {
    type: 'prediction_settled',
    matchId,
    ...payload,
  });
};

export const broadcastRealMatchUpdate = (matchSnapshot, meta = {}) => {
  if (!ioInstance || !matchSnapshot?.matchId) return;
  ioInstance.emit('match_update', {
    type: 'match_update',
    matchId: matchSnapshot.matchId,
    match: matchSnapshot,
    ...meta,
  });
};
