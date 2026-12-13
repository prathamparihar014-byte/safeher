import http from 'http';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { initSocket } from './services/socket.service.js';
import { checkOverdueJourneys } from './controllers/journeys.controller.js';

async function start() {
  await connectDB(env.mongodbUri);
  console.log('Connected to MongoDB');

  const app = createApp();
  const server = http.createServer(app);
  initSocket(server);

  setInterval(() => {
    checkOverdueJourneys();
  }, 30 * 1000);

  server.listen(env.port, () => {
    console.log(`SafeHer API listening on http://localhost:${env.port}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
