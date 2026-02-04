import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { gameRouter } from './routes/game.js';
import { RoomManager } from './game/rooms.js';

function logError(label, err) {
  const message = err?.message ?? String(err);
  const stack = err?.stack ?? '';
  console.error(`[${label}]`, message);
  if (stack) console.error(stack);
}

process.on('uncaughtException', (err) => {
  logError('uncaughtException', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('[unhandledRejection]', reason);
  if (reason && typeof reason === 'object' && 'stack' in reason) console.error(reason.stack);
});

const app = express();
const httpServer = createServer(app);

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

const io = new Server(httpServer, {
  cors: { origin: true },
  pingTimeout: 10000,
  pingInterval: 5000,
});

const roomManager = new RoomManager(io);

app.use('/api', gameRouter(roomManager));

io.on('connection', (socket) => {
  socket.on('join-lobby', (payload) => {
    try {
      const { playerName, tableId, roomCode, createNew } = payload || {};
      const tableIdOrCode = createNew ? null : (roomCode || tableId);
      roomManager.handleJoinLobby(socket, playerName, tableIdOrCode, { createNew });
    } catch (err) {
      logError('join-lobby', err);
      socket.emit('lobby-error', { message: err?.message || 'Server error' });
    }
  });

  socket.on('webrtc-signal', (payload) => {
    try {
      const { to, signal, type } = payload || {};
      roomManager.relaySignal(socket.id, to, signal, type);
    } catch (err) {
      logError('webrtc-signal', err);
    }
  });

  socket.on('play-card', (payload) => {
    try {
      const { cardIndex, wildColor } = payload || {};
      roomManager.handlePlayCard(socket, cardIndex, wildColor);
    } catch (err) {
      logError('play-card', err);
      socket.emit('play-error', { reason: err?.message || 'Server error' });
    }
  });

  socket.on('draw-card', () => {
    try {
      roomManager.handleDrawCard(socket);
    } catch (err) {
      logError('draw-card', err);
    }
  });

  socket.on('say-uno', () => {
    try {
      roomManager.handleSayUno(socket);
    } catch (err) {
      logError('say-uno', err);
    }
  });

  socket.on('disconnect', (reason) => {
    try {
      roomManager.handleDisconnect(socket.id);
    } catch (err) {
      logError('disconnect', err);
    }
  });
});

const PORT = process.env.PORT || 4000;
const HOST = process.env.HOST || '0.0.0.0';
httpServer.listen(PORT, HOST, () => {
  console.log(`Server running on http://${HOST}:${PORT}`);
});

export { io, roomManager };
