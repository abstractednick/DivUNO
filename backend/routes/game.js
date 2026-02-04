import { Router } from 'express';
import { networkInterfaces } from 'os';

export function gameRouter(roomManager) {
  const router = Router();

  router.get('/network-url', (req, res) => {
    const port = process.env.FRONTEND_PORT || 3000;
    const scheme = process.env.FRONTEND_HTTPS === 'true' ? 'https' : 'http';
    const nets = networkInterfaces();
    for (const name of Object.keys(nets)) {
      for (const net of nets[name]) {
        if (net.family === 'IPv4' && !net.internal) {
          return res.json({ url: `${scheme}://${net.address}:${port}` });
        }
      }
    }
    res.json({ url: null });
  });

  router.get('/tables', (req, res) => {
    const tables = [];
    for (const room of roomManager.rooms.values()) {
      if (room.sockets.length >= room.engine.players.length && room.engine.players.length > 0) {
        tables.push({
          id: room.id,
          playerCount: room.sockets.length,
          maxPlayers: 6,
          gameStarted: room.engine.started,
        });
      }
    }
    res.json({ tables });
  });

  router.get('/health', (req, res) => {
    res.json({ ok: true, ts: Date.now() });
  });

  return router;
}
