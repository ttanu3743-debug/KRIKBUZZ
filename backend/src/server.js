import http from 'node:http';
import { createApp } from './app.js';
import {
  connectDatabase,
  disconnectDatabase,
  startMongoReconnectLoop,
  stopMongoReconnectLoop,
} from './config/db.js';
import { connectPostgres, disconnectPostgres } from './config/postgres.js';
import { env } from './config/env.js';
import {
  startCricketApiSync,
  stopCricketApiSync,
} from './services/cricketApi/matchSync.service.js';
import { startDemoSimulator, stopDemoSimulator } from './simulator/matchSimulator.js';
import { initSocket } from './socket/index.js';

const app = createApp();
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "KRIKBUZZ Live API is running!"
  });
});

const server = http.createServer(app);

initSocket(server);

const start = async () => {
  const [mongoConnected] = await Promise.all([
    connectDatabase(),
    connectPostgres(),
  ]);

  const startMatchServices = () => {
    if (process.env.ENABLE_DEMO_SIMULATOR !== 'false') {
      startDemoSimulator();
    }
    startCricketApiSync();
  };

  if (mongoConnected) {
    startMatchServices();
  } else {
    console.warn(
      '[MongoDB] Will retry connecting every 15s automatically once Atlas Network Access allows this IP.'
    );
    startMongoReconnectLoop(startMatchServices, 15_000);
  }

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `[Krikbuzz Live API] Port ${env.port} is already in use. ` +
        'Stop the other running backend terminal (or change PORT in backend/.env) and try again.'
      );
      process.exit(1);
    }
    console.error('[Krikbuzz Live API] Server error:', err);
    process.exit(1);
  });

  server.listen(env.port, () => {
    console.log(
      `[Krikbuzz Live API] Listening on http://localhost:${env.port} (${env.nodeEnv})`
    );
    console.log('[Krikbuzz Live WS] Socket.IO ready on path /ws');
  });
};

start();

const shutdown = (signal) => {
  console.log(`[Krikbuzz Live API] Received ${signal}. Shutting down...`);
  stopDemoSimulator();
  stopCricketApiSync();
  stopMongoReconnectLoop();
  server.close(async () => {
    await Promise.all([disconnectDatabase(), disconnectPostgres()]);
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

